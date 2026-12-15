// Who receives the next pot. Shared by the server and the circle screen.
//
// The rotation skips "You" (member m1): in this demo every contribution leaves
// the sender's own node and every pot lands on the recipient node, so a round
// "paid to You" would only move your own money out of your balance. The
// sender is a contributor in every round instead.

import type { Circle } from "./types";

export const YOU_ID = "m1";

export function nextCircleRecipient(circle: Pick<Circle, "members" | "recipientId">): string {
  const n = circle.members.length;
  const start = circle.members.findIndex((m) => m.id === circle.recipientId);
  for (let step = 1; step <= n; step++) {
    const member = circle.members[(start + step + n) % n];
    if (member.id !== YOU_ID) return member.id;
  }
  return circle.recipientId;
}
