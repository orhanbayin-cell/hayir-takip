import { redirect } from "next/navigation";
import { apiUser } from "@/lib/auth/guards";
import { ConversationThread } from "@/components/conversation-thread";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser();
  if (!user) redirect("/giris");
  const { id } = await params;
  return <ConversationThread id={id} mode="messages"/>;
}
