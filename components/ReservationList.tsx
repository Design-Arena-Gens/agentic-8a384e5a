'use client';

import { Reservation } from "@/lib/assistant";
import { formatReservationDate } from "@/lib/time";

type Props = {
  reservations: Reservation[];
  onSelect?: (reservation: Reservation) => void;
};

export function ReservationList({ reservations, onSelect }: Props) {
  if (!reservations.length) {
    return (
      <div className="glass rounded-2xl border border-slate-700/40 p-4 text-sm text-slate-300">
        <p>No upcoming reservations yet. Let’s get one on the books.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reservations.map((reservation) => (
        <button
          key={reservation.id}
          onClick={() => onSelect?.(reservation)}
          className="glass w-full rounded-2xl border border-slate-700/40 p-4 text-left text-sm text-slate-100 transition hover:border-brand-400/60 hover:text-white hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70"
        >
          <div className="flex items-center justify-between">
            <p className="font-semibold text-white">
              {reservation.name || "Guest"} · party of {reservation.partySize}
            </p>
            <span className="text-xs uppercase tracking-wide text-brand-200">
              Confirmed
            </span>
          </div>
          <p className="mt-2 text-slate-200">
            {formatReservationDate(new Date(reservation.datetime))}
          </p>
          {reservation.specialRequests ? (
            <p className="mt-2 text-xs text-slate-400">
              Notes: {reservation.specialRequests}
            </p>
          ) : null}
        </button>
      ))}
    </div>
  );
}

