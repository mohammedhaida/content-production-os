import { WebClient } from "@slack/web-api";

export const slack = (token: string) => new WebClient(token, { ...(process.env.SLACK_TEST_API ? { slackApiUrl: process.env.SLACK_TEST_API } : {}), retryConfig: { retries: 1 } });

const code = (e: unknown) => (e as { data?: { error?: string } })?.data?.error;

export async function createChannel(token: string, base: string, suffix: string) {
  const web = slack(token);
  const make = (name: string) => web.conversations.create({ name: name.slice(0, 80), is_private: true });
  const name = `${base.slice(0, 60) || "client"}-${suffix}`;
  const r = await make(name).catch((e) => {
    if (code(e) === "name_taken") return make(`${name}-${Math.random().toString(36).slice(2, 6)}`);
    throw e;
  });
  return { id: r.channel!.id!, name: r.channel!.name ?? name };
}
/** Fine to repeat: people already in the channel are not an error. */
export async function invite(token: string, channel: string, users: string[]) {
  for (const user of users)
    await slack(token).conversations.invite({ channel, users: user }).catch((e) => { if (!["already_in_channel", "cant_invite_self"].includes(code(e) ?? "")) throw e; });
}
export const say = (token: string, channel: string, text: string) => slack(token).chat.postMessage({ channel, text });
