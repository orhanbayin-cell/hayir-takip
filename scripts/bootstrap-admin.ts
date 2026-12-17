import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { hash } from "@node-rs/argon2";
import { db } from "../src/lib/db";

async function readHidden(question: string) {
  stdout.write(question);
  if (!stdin.isTTY || !stdin.setRawMode) throw new Error("Bootstrap komutu etkileşimli terminalde çalıştırılmalıdır.");
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  let value = "";
  try {
    for await (const chunk of stdin) {
      for (const char of chunk) {
        if (char === "\u0003") throw new Error("İptal edildi.");
        if (char === "\r" || char === "\n") { stdout.write("\n"); return value; }
        if (char === "\u007f" || char === "\b") { value = value.slice(0, -1); continue; }
        value += char;
      }
    }
  } finally {
    stdin.setRawMode(false);
    stdin.pause();
  }
  return value;
}

async function main() {
  const existing = await db.user.findFirst({ where: { role: "SUPER_ADMIN" } });
  if (existing) throw new Error("Baş yönetici zaten mevcut; bootstrap yalnızca boş kurulumda kullanılabilir.");

  const rl = createInterface({ input: stdin, output: stdout });
  const username = (await rl.question("Baş yönetici kullanıcı adı [yusuf.tunali]: ")).trim().toLocaleLowerCase("tr-TR") || "yusuf.tunali";
  rl.close();
  const password = await readHidden("Geçici şifre (en az 12 karakter): ");
  if (password.length < 12) throw new Error("Geçici şifre en az 12 karakter olmalıdır.");
  const passwordHash = await hash(password, { memoryCost: 65536, timeCost: 3, parallelism: 1 });
  const user = await db.user.create({ data: {
    fullName: "Yusuf Tunalı",
    username,
    passwordHash,
    role: "SUPER_ADMIN",
    mustChangePassword: true,
    isActive: true
  } });
  await db.auditLog.create({ data: { action: "SUPER_ADMIN_BOOTSTRAPPED", entityType: "User", entityId: user.id } });
  stdout.write(`Baş yönetici ${username} oluşturuldu. İlk girişte şifre değiştirme ve TOTP kurulumu zorunludur.\n`);
}

main().catch((error: unknown) => {
  stdout.write(`Bootstrap başarısız: ${error instanceof Error ? error.message : "Bilinmeyen hata"}\n`);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
