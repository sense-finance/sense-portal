import { Event } from "ethers";

export async function filterEventsBySender(promise: Promise<Event[]>, sender: string): Promise<Event[]> {
  return promise
    .then((evts) =>
      Promise.all(evts.map((e) => e.getTransaction().then((tx) => (tx.from === sender ? e : undefined))))
    )
    .then((evts) => evts.filter((e) => !!e) as Event[]);
}
