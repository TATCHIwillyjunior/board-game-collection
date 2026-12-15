"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type PlayerScore = {
  playerName: string;
  score: string;
};

type Props = {
  slug: string;
  minPlayers: number;
  maxPlayers: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function PlaySessionForm({ slug, minPlayers, maxPlayers }: Props) {
  const router = useRouter();
  const [playedAt, setPlayedAt] = useState("");
  const [playerCount, setPlayerCount] = useState(minPlayers);
  const [players, setPlayers] = useState<PlayerScore[]>(
    Array.from({ length: minPlayers }, () => ({ playerName: "", score: "" })),
  );
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function updatePlayerCount(count: number) {
    setPlayerCount(count);
    setPlayers((current) =>
      Array.from(
        { length: count },
        (_, index) => current[index] ?? { playerName: "", score: "" },
      ),
    );
    setStatus("idle");
    setError(null);
    setFieldErrors({});
  }

  function updatePlayer(index: number, field: keyof PlayerScore, value: string) {
    setPlayers((current) =>
      current.map((player, playerIndex) =>
        playerIndex === index ? { ...player, [field]: value } : player,
      ),
    );
    setStatus("idle");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setError(null);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const payload = {
      playedAt,
      playerCount,
      winnerName: String(formData.get("winnerName") ?? ""),
      scores: players.map((player) => ({
        playerName: player.playerName,
        score: Number(player.score),
      })),
      notes: String(formData.get("notes") ?? ""),
    };

    try {
      const response = await fetch(`/api/games/${encodeURIComponent(slug)}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const value: unknown = await response.json();

      if (!response.ok) {
        if (isRecord(value) && typeof value.error === "string") {
          setError(value.error);
          if (isRecord(value.fields)) {
            setFieldErrors(
              Object.fromEntries(
                Object.entries(value.fields).filter(
                  (entry): entry is [string, string] =>
                    typeof entry[1] === "string",
                ),
              ),
            );
          }
        } else {
          setError(`The API answered ${response.status}.`);
        }
        setStatus("error");
        return;
      }

      setStatus("success");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Network error.",
      );
      setStatus("error");
    }
  }

  return (
    <section
      className="mt-10 rounded-xl border border-zinc-200 bg-white p-6 text-zinc-900 shadow-sm"
      aria-labelledby="record-session-heading"
    >
      <h2 id="record-session-heading" className="text-2xl font-semibold">
        Record a play session
      </h2>
      <p className="mt-2 text-sm text-zinc-600">
        Add the date, players, winner, and scores to the play history.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">
            Date played
            <input
              name="playedAt"
              type="date"
              value={playedAt}
              onChange={(event) => setPlayedAt(event.target.value)}
              required
              aria-invalid={Boolean(fieldErrors.playedAt)}
              className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
            />
            {fieldErrors.playedAt && (
              <span className="font-normal text-red-700">
                {fieldErrors.playedAt}
              </span>
            )}
          </label>

          <label className="grid gap-2 text-sm font-medium">
            Number of players
            <select
              name="playerCount"
              value={playerCount}
              onChange={(event) => updatePlayerCount(Number(event.target.value))}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-2 font-normal"
            >
              {Array.from(
                { length: maxPlayers - minPlayers + 1 },
                (_, index) => minPlayers + index,
              ).map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
            {fieldErrors.playerCount && (
              <span className="font-normal text-red-700">
                {fieldErrors.playerCount}
              </span>
            )}
          </label>
        </div>

        <fieldset className="grid gap-4">
          <legend className="text-sm font-medium">Player scores</legend>
          {players.map((player, index) => (
            <div key={index} className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium">
                Player {index + 1}
                <input
                  type="text"
                  value={player.playerName}
                  onChange={(event) =>
                    updatePlayer(index, "playerName", event.target.value)
                  }
                  required
                  maxLength={80}
                  aria-invalid={Boolean(
                    fieldErrors[`scores.${index}.playerName`],
                  )}
                  className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
                />
                {fieldErrors[`scores.${index}.playerName`] && (
                  <span className="font-normal text-red-700">
                    {fieldErrors[`scores.${index}.playerName`]}
                  </span>
                )}
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Score
                <input
                  type="number"
                  value={player.score}
                  onChange={(event) =>
                    updatePlayer(index, "score", event.target.value)
                  }
                  required
                  min={-10000}
                  max={10000}
                  step={1}
                  aria-invalid={Boolean(fieldErrors[`scores.${index}.score`])}
                  className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
                />
                {fieldErrors[`scores.${index}.score`] && (
                  <span className="font-normal text-red-700">
                    {fieldErrors[`scores.${index}.score`]}
                  </span>
                )}
              </label>
            </div>
          ))}
          {fieldErrors.scores && (
            <p className="text-sm text-red-700">{fieldErrors.scores}</p>
          )}
        </fieldset>

        <label className="grid gap-2 text-sm font-medium">
          Winner
          <input
            name="winnerName"
            type="text"
            maxLength={80}
            required
            aria-invalid={Boolean(fieldErrors.winnerName)}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
          />
          {fieldErrors.winnerName && (
            <span className="font-normal text-red-700">
              {fieldErrors.winnerName}
            </span>
          )}
        </label>

        <label className="grid gap-2 text-sm font-medium">
          Notes (optional)
          <textarea
            name="notes"
            rows={3}
            maxLength={500}
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal"
          />
          {fieldErrors.notes && (
            <span className="font-normal text-red-700">
              {fieldErrors.notes}
            </span>
          )}
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {status === "success" && (
          <p role="status" className="text-sm font-medium text-emerald-800">
            Session recorded. The play history has been updated.
          </p>
        )}

        <button
          type="submit"
          disabled={status === "submitting"}
          className="w-fit rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
        >
          {status === "submitting" ? "Saving session..." : "Record session"}
        </button>
      </form>
    </section>
  );
}
