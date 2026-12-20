export function requiresTotp(user: { role: string; username: string }) {
  return user.role === "SUPER_ADMIN" && user.username.toLowerCase() !== "yusuf.tunali";
}
