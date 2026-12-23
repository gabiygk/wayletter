import { z } from 'zod';
import type { Alert, FlightState } from './live';
import { LookId, Ops, type Trip } from './model';

/** Stickers people can pick as their face. */
export const FACES = ['cat', 'fox', 'daruma', 'onigiri', 'monkey', 'deer', 'koi', 'crane', 'snowman', 'crab', 'fuji', 'ramen'] as const;
const Name = z.string().trim().min(1).max(30);
const Face = z.enum(FACES);
const Id = z.string().min(1).max(40);

export const MOST_PEOPLE = 12;
export const MOST_TRIPS = 30;

/** Everything the app can ask the server for. */
export const Ask = z.discriminatedUnion('do', [
  z.object({ do: z.literal('start'), name: Name, face: Face }),
  z.object({ do: z.literal('home') }),
  z.object({ do: z.literal('profile'), name: Name, face: Face }),
  z.object({ do: z.literal('new'), title: z.string().trim().min(1).max(60), look: LookId }),
  z.object({ do: z.literal('open'), trip: Id }),
  z.object({ do: z.literal('edit'), trip: Id, ops: Ops }),
  /** The code to share. `fresh` stops the old one working. */
  z.object({ do: z.literal('invite'), trip: Id, fresh: z.boolean().optional() }),
  z.object({ do: z.literal('peek'), code: z.string().max(200) }),
  z.object({ do: z.literal('join'), code: z.string().max(200) }),
  z.object({ do: z.literal('leave'), trip: Id }),
  z.object({ do: z.literal('kick'), trip: Id, who: Id }),
  z.object({ do: z.literal('drop'), trip: Id }),
  /** Deletes the account. */
  z.object({ do: z.literal('bye') }),
  z.object({ do: z.literal('place'), q: z.string().trim().min(1).max(1500), near: z.object({ lat: z.number(), lng: z.number() }).nullish() }),
  z.object({ do: z.literal('live'), trip: Id }),
]);
export type Ask = z.infer<typeof Ask>;

export type Me = { id: string; name: string; face: string };
export type Member = Me & { owner: boolean };
/** Enough to show a trip in a list. */
export type TripCard = { id: string; title: string; look: LookId; start: string; end: string; cities: string[]; people: Member[] };
export type TripView = { id: string; trip: Trip; people: Member[] };
export type Home = { me: Me; trips: TripCard[] };
export type Invite = { code: string; until: string };
export type Peek = { card: TripCard; by: string; already: boolean };
export type LiveNow = { alerts: Alert[] | null; flights: Record<string, FlightState> };

/** No 0, O, 1, I or L, so a code can be read out loud. */
export const CODE_LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
/** Finds the code in whatever was typed or pasted: the code, a link, or the whole message. */
export function readCode(text: string): string {
  const up = text.toUpperCase();
  const [one] = up.match(new RegExp(`(?<![A-Z0-9])[${CODE_LETTERS}]{4}-[${CODE_LETTERS}]{4}(?![A-Z0-9])`)) ?? [];
  const [, link] = up.match(/\/JOIN\/([A-Z0-9-]+)/) ?? [];
  const plain = (one ?? link ?? up).replace(/[^A-Z0-9]/g, '');
  return new RegExp(`^[${CODE_LETTERS}]{8}$`).test(plain) ? plain : '';
}
export const showCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

export const cardOf = (v: TripView): TripCard => {
  const { trip } = v;
  return {
    id: v.id, title: trip.title, look: trip.look ?? 'blossom', people: v.people,
    start: trip.stops[0]?.start ?? '', end: trip.stops.reduce((m, s) => (s.end > m ? s.end : m), ''),
    cities: [...new Set(trip.stops.map((s) => s.city))],
  };
};
