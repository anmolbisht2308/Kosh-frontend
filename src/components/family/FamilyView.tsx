"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useAuth } from "../Auth";
import { Kalam } from "../ui/Illustrations";
import { Modal } from "../ui/overlay";
import { toast } from "../ui/Toast";
import { dateIN } from "@/lib/format";
import {
  GENERATION,
  acceptInvite,
  declineInvite,
  familyChanged,
  relationLabel,
  sendInvite,
  unlinkMember,
  useFamily,
  withdrawInvite,
  type Family,
  type FamilyMember,
  type IncomingInvite,
  type Relation,
} from "@/lib/family";
import { Avatar, FamilyTabs, MAIN, RelationSelect } from "./parts";

/* The family tree: who you're linked with, laid out by generation, plus invites waiting on either side.
   Linking is two-sided: one person adds the other's email, the other accepts in Kosh. Either can unlink. */

export function FamilyView() {
  const { data, error, reload } = useFamily();
  const [adding, setAdding] = useState(false);
  const [unlinking, setUnlinking] = useState<FamilyMember | null>(null);

  if (!data)
    return (
      <main className={MAIN} aria-busy={!error} aria-label="Family">
        <Head incoming={0} onAdd={() => setAdding(true)} />
        {error ? <Problem message={error} onRetry={reload} /> : <TreeSkeleton />}
      </main>
    );

  const full = data.members.length + data.outgoing.length >= data.limit;
  return (
    <main className={MAIN}>
      <Head incoming={data.incoming.length} onAdd={full ? undefined : () => setAdding(true)} />
      <div className="mt-8 space-y-12">
        {data.incoming.length > 0 && <Incoming invites={data.incoming} />}
        <Tree family={data} onAdd={full ? undefined : () => setAdding(true)} />
        <Manage family={data} onUnlink={setUnlinking} />
        <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
          Linked family members can see each other&apos;s holdings and totals. Nobody can change anyone else&apos;s portfolio. Kosh is not investment advice.
        </p>
      </div>
      {adding && <AddMember onClose={() => setAdding(false)} />}
      {unlinking && <Unlink member={unlinking} onClose={() => setUnlinking(null)} />}
    </main>
  );
}

function Head({ incoming, onAdd }: { incoming: number; onAdd?: () => void }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="eyebrow">Family</p>
        <h1 className="page-title mt-1">Family tree</h1>
        <p className="mt-1.5 max-w-xl text-sm text-ink-2">Link accounts with your family by email to see everyone&apos;s investments in one place. Nothing is shared until they accept.</p>
        <div className="mt-4">
          <FamilyTabs incoming={incoming} />
        </div>
      </div>
      {onAdd && (
        <button onClick={onAdd} className="btn-thread">
          + Add family member
        </button>
      )}
    </header>
  );
}

/* ---------- invites waiting for you ---------- */
function Incoming({ invites }: { invites: IncomingInvite[] }) {
  return (
    <section aria-labelledby="inv-h">
      <h2 id="inv-h" className="section-title">
        Invites for you
      </h2>
      <ul className="mt-4 space-y-3">
        {invites.map((inv) => (
          <InviteCard key={inv.id} inv={inv} />
        ))}
      </ul>
    </section>
  );
}

function InviteCard({ inv }: { inv: IncomingInvite }) {
  const [relation, setRelation] = useState<Relation>(inv.suggested);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const act = async (kind: "accept" | "decline") => {
    setBusy(kind);
    try {
      if (kind === "accept") {
        await acceptInvite(inv.id, relation);
        toast.success(`You're now linked with ${inv.name}`);
      } else {
        await declineInvite(inv.id);
        toast.info("Invite declined");
      }
      familyChanged();
    } catch (e) {
      toast.error(e);
      setBusy(null);
    }
  };
  return (
    <li className="rise panel border-haldi bg-haldi-soft/40 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Avatar name={inv.name} />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink">
            <span className="font-semibold">{inv.name}</span> wants to link with you
          </p>
          <p className="truncate text-sm text-ink-3">{inv.email}</p>
          <p className="mt-1 text-sm text-ink-2">They added you as their {relationLabel(inv.they_call_you).toLowerCase()}.</p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,16rem)_1fr] sm:items-end">
        <RelationSelect id={`rel-${inv.id}`} label={`${inv.name} is your`} value={relation} onChange={setRelation} />
        <p className="text-sm text-ink-2">If you accept, {inv.name} sees your portfolio and you see theirs. Either of you can unlink at any time.</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" disabled={!!busy} onClick={() => act("accept")}>
          {busy === "accept" ? "Linking…" : "Accept and link"}
        </button>
        <button className="btn-ghost" disabled={!!busy} onClick={() => act("decline")}>
          {busy === "decline" ? "Declining…" : "Decline"}
        </button>
      </div>
    </li>
  );
}

/* ---------- the tree ---------- */
type Node = { key: string; name: string; relation: Relation; pending: boolean; userId?: string };
const ROW_LABEL: Record<number, string> = { 2: "Grandparents", 1: "Parents and elders", 0: "Your generation", [-1]: "Children", [-2]: "Grandchildren" };
const SIDE: Partial<Record<Relation, number>> = { spouse: 1, partner: 1 }; // partners sit to your right, siblings to your left

function Tree({ family, onAdd }: { family: Family; onAdd?: () => void }) {
  const { user } = useAuth();
  const nodes: Node[] = [
    ...family.members.map((m) => ({ key: m.link_id, name: m.name, relation: m.relation, pending: false, userId: m.user_id })),
    ...family.outgoing.map((o) => ({ key: o.id, name: o.email, relation: o.relation, pending: true })),
  ];
  const others = nodes.filter((n) => n.relation === "other");
  const ranked = nodes.filter((n) => n.relation !== "other");
  const gens = [2, 1, 0, -1, -2].filter((g) => g === 0 || ranked.some((n) => GENERATION[n.relation] === g));
  const meName = family.me.name || user?.name || "You";

  return (
    <section aria-labelledby="tree-h">
      <h2 id="tree-h" className="section-title">
        Your family
      </h2>
      <p className="mt-0.5 text-sm text-ink-3">
        {family.members.length ? `${family.members.length} linked` : "No one linked yet"}
        {family.outgoing.length ? ` · ${family.outgoing.length} invite${family.outgoing.length === 1 ? "" : "s"} waiting` : ""}
      </p>
      <div className="ledger mt-4 overflow-hidden rounded-lg border border-rule py-6 pl-10 pr-4 sm:pl-12 sm:pr-6">
        <ol aria-label="Family tree, by generation">
          {gens.map((g, i) => {
            const row = ranked.filter((n) => GENERATION[n.relation] === g);
            const left = g === 0 ? row.filter((n) => !SIDE[n.relation]) : row;
            const right = g === 0 ? row.filter((n) => SIDE[n.relation]) : [];
            return (
              <li key={g}>
                {i > 0 && <span aria-hidden className="mx-auto block h-7 w-px bg-rule-strong" />}
                <p className="eyebrow mb-2 text-center">{ROW_LABEL[g]}</p>
                <ul className="flex flex-wrap items-stretch justify-center gap-3">
                  {left.map((n) => (
                    <TreeNode key={n.key} n={n} />
                  ))}
                  {g === 0 && (
                    <li className="flex w-32 flex-col items-center rounded-lg border-2 border-ink bg-card px-3 py-3 text-center sm:w-36">
                      <Avatar name={meName} self />
                      <span className="mt-2 w-full truncate text-sm font-semibold text-ink">{meName}</span>
                      <span className="text-xs text-ink-3">You</span>
                    </li>
                  )}
                  {right.map((n) => (
                    <TreeNode key={n.key} n={n} />
                  ))}
                </ul>
              </li>
            );
          })}
          {others.length > 0 && (
            <li className="mt-8 border-t border-dashed border-rule-strong pt-5">
              <p className="eyebrow mb-2 text-center">Other family</p>
              <ul className="flex flex-wrap justify-center gap-3">
                {others.map((n) => (
                  <TreeNode key={n.key} n={n} />
                ))}
              </ul>
            </li>
          )}
        </ol>
        {!family.members.length && !family.outgoing.length && (
          <p className="mx-auto mt-6 max-w-sm text-center text-sm text-ink-2">Add a parent, partner or child by their email. When they accept, you&apos;ll both see the whole family&apos;s investments together.</p>
        )}
        {onAdd && (
          <div className="mt-6 flex justify-center">
            <button onClick={onAdd} className="inline-flex min-h-10 items-center gap-2 rounded-md border-2 border-dashed border-rule-strong bg-card px-4 text-sm font-medium text-ink-2 transition-colors hover:border-ink hover:text-ink">
              <span aria-hidden className="text-base leading-none">
                +
              </span>
              Add a family member
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function TreeNode({ n }: { n: Node }) {
  const body = (
    <>
      <Avatar name={n.name} />
      <span className="mt-2 w-full truncate text-sm font-semibold text-ink" title={n.name}>
        {n.name}
      </span>
      <span className="text-xs text-ink-3">{relationLabel(n.relation)}</span>
      {n.pending && <span className="stamp mt-1.5 border-haldi-ink text-haldi-ink">Invited</span>}
    </>
  );
  const cls = "flex w-32 flex-col items-center rounded-lg border bg-card px-3 py-3 text-center sm:w-36";
  return (
    <li className="flex">
      {n.pending ? (
        <div className={`${cls} border-dashed border-rule-strong`} aria-label={`${n.name}, ${relationLabel(n.relation)}, invited, waiting for them to accept`}>
          {body}
        </div>
      ) : (
        <Link href={`/app/family/dashboard#m-${n.userId}`} className={`${cls} border-rule transition-colors hover:border-ink`}>
          {body}
        </Link>
      )}
    </li>
  );
}

function TreeSkeleton() {
  return (
    <div className="mt-8">
      <div className="skeleton h-5 w-36" />
      <div className="skeleton mt-5 h-64 w-full rounded-lg" />
      <div className="mt-10 divide-y divide-rule border-y border-rule">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3 py-4">
            <div className="skeleton size-10 rounded-full" />
            <div className="flex-1">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton mt-2 h-3 w-56 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- linked people and invites you sent ---------- */
function Manage({ family, onUnlink }: { family: Family; onUnlink: (m: FamilyMember) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!family.members.length && !family.outgoing.length) return null;
  const withdraw = async (id: string) => {
    setBusy(id);
    try {
      await withdrawInvite(id);
      toast.info("Invite withdrawn");
      familyChanged();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-labelledby="manage-h" className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
      <div>
        <h2 id="manage-h" className="section-title">
          Linked
        </h2>
        <p className="mt-0.5 text-sm text-ink-3">You see each other&apos;s portfolios. Either of you can unlink.</p>
        {family.members.length ? (
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {family.members.map((m) => (
              <li key={m.link_id} className="flex items-center gap-3 py-3">
                <Avatar name={m.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">
                    {m.name} <span className="font-normal text-ink-3">· {relationLabel(m.relation)}</span>
                  </p>
                  <p className="truncate text-xs text-ink-3">
                    {m.email}
                    {m.since ? ` · since ${dateIN(m.since)}` : ""}
                  </p>
                </div>
                <button onClick={() => onUnlink(m)} className="btn-quiet shrink-0 text-loss" aria-label={`Unlink ${m.name}`}>
                  Unlink
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 border-y border-rule py-4 text-sm text-ink-3">No one yet.</p>
        )}
      </div>
      <div>
        <h2 className="section-title">Invites you sent</h2>
        <p className="mt-0.5 text-sm text-ink-3">They see these when they open Kosh with that email.</p>
        {family.outgoing.length ? (
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {family.outgoing.map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-3">
                <Avatar name={o.email} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{o.email}</p>
                  <p className="truncate text-xs text-ink-3">
                    {relationLabel(o.relation)} · waiting · expires {dateIN(o.expires_at)}
                  </p>
                </div>
                <button disabled={busy === o.id} onClick={() => withdraw(o.id)} className="btn-quiet shrink-0" aria-label={`Withdraw invite to ${o.email}`}>
                  {busy === o.id ? "Withdrawing…" : "Withdraw"}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 border-y border-rule py-4 text-sm text-ink-3">None waiting.</p>
        )}
      </div>
    </section>
  );
}

/* ---------- dialogs ---------- */
function AddMember({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [relation, setRelation] = useState<Relation>("mother");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const r = await sendInvite(email.trim(), relation);
      toast.success(`Invite sent to ${r.invite.email}`);
      familyChanged();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't send the invite");
      setBusy(false);
    }
  };
  return (
    <Modal title="Add a family member" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="fam-email" className="label">
            Their email
          </label>
          <input id="fam-email" type="email" inputMode="email" autoComplete="off" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} aria-describedby={err ? "fam-err" : "fam-hint"} />
          <p id="fam-hint" className="hint">
            The email they use (or will use) for Kosh.
          </p>
        </div>
        <RelationSelect id="fam-rel" label="They are your" value={relation} onChange={setRelation} />
        <div className="rounded-md bg-sunk p-3 text-sm text-ink-2">
          <p className="font-medium text-ink">What happens next</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>They see your invite in Kosh the next time they open it with this email. No account yet? They can sign up with it.</li>
            <li>When they accept, you each see the other&apos;s holdings and totals. Nobody can change anyone else&apos;s portfolio.</li>
            <li>Either of you can unlink at any time.</li>
          </ul>
        </div>
        {err && (
          <p id="fam-err" role="alert" className="text-sm text-loss">
            {err}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !email.trim()}>
            {busy ? "Sending…" : "Send invite"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Unlink({ member, onClose }: { member: FamilyMember; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await unlinkMember(member.link_id);
      toast.info(`Unlinked from ${member.name}`);
      familyChanged();
      onClose();
    } catch (e) {
      toast.error(e);
      setBusy(false);
    }
  };
  return (
    <Modal title={`Unlink ${member.name}?`} onClose={onClose}>
      <p className="text-sm text-ink-2">You&apos;ll stop seeing each other&apos;s portfolios straight away. {member.name} won&apos;t get a message, but you&apos;ll disappear from their family tree. Either of you can invite the other again later.</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Keep linked
        </button>
        <button className="btn-primary bg-loss hover:bg-loss/90" disabled={busy} onClick={go}>
          {busy ? "Unlinking…" : "Unlink"}
        </button>
      </div>
    </Modal>
  );
}

function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section role="alert" className="rise mx-auto mt-8 flex max-w-md flex-col items-center py-12 text-center">
      <Kalam className="h-auto w-28" />
      <h2 className="mt-5 section-title">Couldn&apos;t load your family</h2>
      <p className="mt-1.5 text-sm text-ink-2">{message}</p>
      <button onClick={onRetry} className="btn-ghost mt-5">
        Try again
      </button>
    </section>
  );
}
