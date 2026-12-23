import { defineDurable } from "@zapier/zapier-durable";
import { createZapierSdk } from "@zapier/zapier-sdk";
import { z } from "zod";

/**
 * Allocation automation #23, Rematch Request Process: the Slack post after a matched rematch.
 *
 * The Example Co platform API builds the message (the team's own #matchingupdates format) and
 * POSTs { text, channel } to this workflow's catch hook. This workflow only relays it to Slack
 * through the TDW/OD workspace connection, posting as a bot named "Allocation".
 *
 * Posts go to a channel only if it is in LIVE_CHANNELS: #allocation-bot-test (the shadow run's
 * test channel) and, since 1 Dec 2026 (<Name> in the team meeting, <Name>'s go), the real
 * channel #matchingupdates-au (<SLACK_ID>) that <Name> confirmed. Any other channel still goes
 * to <Name>'s DM, labelled with the channel the platform asked for. Which of the two the
 * platform posts to is the API's ALLOCATION_REMATCH_SLACK_CHANNEL_ID setting.
 *
 * #22 Cohort Replacements (2 Dec 2026) reuses this relay and adds two optional fields:
 * - thread_match: reply in the thread of the newest of the channel's last 200 messages whose
 *   text contains it (the #onboarding "Cohort Replacements" post's numbered line). Runs are
 *   asynchronous, so a parent sent a moment earlier may still be posting: the lookup is tried
 *   three times, 10 seconds apart, before the reply goes top level.
 * - link_names: "no" keeps plain-text group names ("@allocation") plain, so nobody is pinged.
 * Without them a post is exactly as before.
 *
 * #22 live (4 Dec 2026, <Name> confirmed staging; agreed at the 4 Dec meeting): #onboarding
 * (<SLACK_ID>) for the "Doer Unmatching" and "Cohort Replacements" posts, and the HR channel
 * (<SLACK_ID>) for the HR "Doer Unmatching" post, are allowed too. Which channel the platform
 * asks for is the API's ALLOCATION_COHORT_REPLACEMENT_*_CHANNEL_ID settings (stage keeps the
 * test channel).
 *
 * The platform gets its answer from the catch hook before this run posts, so a post Slack
 * refuses (the posting account, subscriptions.slack, not in the channel, say) would be lost
 * silently. Since 4 Dec 2026 a refused post goes to <Name>'s DM instead, labelled with the
 * channel and Slack's error, and a thread lookup Slack refuses posts top level.
 */

const sdk = createZapierSdk();

const SLACK_APP_KEY = "SlackCLIAPI";
const SLACK_CONNECTION = "slack_tdw_od";
/** <Name>, the fallback recipient for any channel not allowed below. */
const TEST_DM_USER = "<SLACK_ID>";
/** Channels the bot may post in: #allocation-bot-test, #matchingupdates-au, #onboarding and the HR channel. */
const LIVE_CHANNELS = new Set<string>(["<SLACK_ID>", "<SLACK_ID>", "<SLACK_ID>", "<SLACK_ID>"]);
const BOT_NAME = "Allocation";
const THREAD_LOOKUPS = 3;
const THREAD_LOOKUP_WAIT_SECONDS = 10;

const InputSchema = z
  .object({
    text: z.string().nullable().optional(),
    channel: z.string().nullable().optional(),
    thread_match: z.string().nullable().optional(),
    link_names: z.string().nullable().optional(),
  })
  .loose();

/** Slack's escaping of a stored message's text, undone, so the match reads the text as written. */
const unescapeSlack = (value: string): string =>
  value.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

async function findThreadParent(channel: string, match: string): Promise<string | null> {
  const url = `https://slack.com/api/conversations.history?channel=${encodeURIComponent(channel)}&limit=200`;
  const response = await sdk.fetch(url, { connection: SLACK_CONNECTION, method: "GET" });
  if (!response.ok) {
    throw new Error(`Slack history returned ${response.status}`);
  }
  const body = (await response.json()) as { ok?: boolean; error?: string; messages?: Array<{ ts?: string; text?: string }> };
  if (!body.ok) {
    throw new Error(`Slack history error: ${body.error ?? "unknown"}`);
  }
  const found = (body.messages ?? []).find((message) => unescapeSlack(message.text ?? "").includes(match));
  return found?.ts ?? null;
}

/** The thread parent, or null when there is none or Slack refuses the lookup (posts top level). */
async function findThreadParentOrNull(channel: string, match: string): Promise<string | null> {
  try {
    return await findThreadParent(channel, match);
  } catch {
    return null;
  }
}

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error)).slice(0, 300);

export default defineDurable({
  name: "allocation-rematch-slack-post",
  inputSchema: InputSchema,
  run: async (ctx, rawInput) => {
    const input = InputSchema.parse(rawInput ?? {});
    const text = (input.text ?? "").trim();
    if (!text) {
      return { skipped: true, reason: "no-text" };
    }
    const requestedChannel = (input.channel ?? "").trim();
    const threadMatch = (input.thread_match ?? "").trim();
    const linkNames = (input.link_names ?? "").trim().toLowerCase() === "no" ? "no" : "yes";

    if (!LIVE_CHANNELS.has(requestedChannel)) {
      const sent = await ctx.step("send-test-dm-to-joseph", async () =>
        sdk.runAction({
          appKey: SLACK_APP_KEY,
          actionType: "write",
          actionKey: "direct_message",
          connection: SLACK_CONNECTION,
          inputs: {
            channel: TEST_DM_USER,
            text: `[#23 TEST: would post to ${requestedChannel || "(no channel)"}${threadMatch ? ", in a thread" : ""}]\n${text}`,
            as_bot: "yes",
            send_multi: "no",
            username: BOT_NAME,
            link_names: "no",
            unfurl: "no",
            add_edit_link: "no",
          },
        }),
      );
      return { mode: "test", requestedChannel, sent: sent.data?.[0] ?? null };
    }

    let threadTs: string | null = null;
    if (threadMatch) {
      threadTs = await ctx.step("find-thread-parent", async () => findThreadParentOrNull(requestedChannel, threadMatch));
      for (let attempt = 1; threadTs === null && attempt < THREAD_LOOKUPS; attempt += 1) {
        await ctx.wait(`wait-for-thread-parent-${attempt}`, THREAD_LOOKUP_WAIT_SECONDS);
        threadTs = await ctx.step(`find-thread-parent-retry-${attempt}`, async () => findThreadParentOrNull(requestedChannel, threadMatch));
      }
    }

    const posted = await ctx.step("post-to-team-channel", async () => {
      try {
        const result = await sdk.runAction({
          appKey: SLACK_APP_KEY,
          actionType: "write",
          actionKey: "channel_message",
          connection: SLACK_CONNECTION,
          inputs: {
            channel: requestedChannel,
            text,
            as_bot: "yes",
            username: BOT_NAME,
            link_names: linkNames,
            unfurl: "no",
            add_edit_link: "no",
            ...(threadTs ? { thread_ts: threadTs } : {}),
          },
        });
        return { ok: true as const, data: result.data?.[0] ?? null, error: null };
      } catch (error) {
        return { ok: false as const, data: null, error: errorText(error) };
      }
    });
    if (!posted.ok) {
      const fallback = await ctx.step("post-refused-dm-to-joseph", async () =>
        sdk.runAction({
          appKey: SLACK_APP_KEY,
          actionType: "write",
          actionKey: "direct_message",
          connection: SLACK_CONNECTION,
          inputs: {
            channel: TEST_DM_USER,
            text: `[Allocation bot could not post to ${requestedChannel}${threadMatch ? " (thread reply)" : ""}: ${posted.error} Please post this by hand.]\n${text}`,
            as_bot: "yes",
            send_multi: "no",
            username: BOT_NAME,
            link_names: "no",
            unfurl: "no",
            add_edit_link: "no",
          },
        }),
      );
      return { mode: "refused", channel: requestedChannel, error: posted.error, fallback: fallback.data?.[0] ?? null };
    }
    return {
      mode: "live",
      channel: requestedChannel,
      threaded: threadTs !== null,
      threadTs,
      posted: posted.data,
    };
  },
});
