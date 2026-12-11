"use client";

import { useState } from "react";
import {
  requestFlatrateUpgrade,
  withdrawFlatrateUpgrade,
  pauseSubscription,
  cancelSubscription,
  undoPendingSubscriptionChange,
  reactivateSubscription,
  switchSubscriptionCourse,
} from "@/lib/actions/subscription";
import { subscriptionStatusLabel, subscriptionStatusColor } from "@/lib/constants/subscription-status";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLocale, useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { KUENDIGUNGSGRUENDE, grundLabel } from "@/lib/subscriptions/kuendigungsgrund";
import { vorgeschlageneDifferenz } from "@/lib/flatrate/upgrade-differenz";
import { tagDavor } from "@/lib/scheduling/dates";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type MySubscriptionRow = {
  id: string;
  name: string;
  courseId: string | null;
  courseName: string | null;
  /** PROJ-51: Der Zeitraum dieses Kurses ist abgelaufen. */
  kursBeendet: boolean;
  /** Leader/Follower/Beide — nur wo der Kurs danach fragt. */
  danceRole: string | null;
  price: number | null;
  status: string;
  pendingStatus: string | null;
  pendingEffectiveDate: string | null;
  /** PROJ-87: Darf dieses Abo auf die Flatrate upgraden? */
  upgradeMoeglich: boolean;
  /** PROJ-87: Eine Anfrage läuft und wartet auf die Bestätigung. */
  upgradeAngefragt: boolean;
  /**
   * PROJ-88: Warum kein Upgrade möglich ist — `null`, wenn es möglich ist oder
   * die Frage sich nicht stellt. Ohne diesen Grund sähe der Kunde die
   * Möglichkeit nirgends und erfuhr auch nicht, warum.
   */
  upgradeGrund: "flatrate" | "pass" | "pending" | "preis" | null;
  /**
   * PROJ-91: Bucht der nächste Lauf den laufenden Zyklus dieses Abos noch voll
   * ab? Dann kommt zur Flatrate nichts dazu, und der Kasten sagt das — eine
   * „Differenz von 0,00 €" wäre eine Zahl, die nichts erklärt.
   */
  zyklusWirdAbgebucht: boolean;
  /**
   * PROJ-96: Bis wann gekündigt oder pausiert werden muss, und zu welchem
   * Datum es dann wirkt. `null`, wenn die Frage sich nicht stellt (das Abo ist
   * nicht aktiv oder eine Änderung ist schon geplant) oder die Rechnung nicht
   * lesbar war — dann fehlt nur der Hinweis, nicht die Möglichkeit.
   */
  kuendigungsfenster: {
    frist: string;
    wirksamZum: string;
    fristAbgelaufen: boolean;
    /** PROJ-107: Letzter Tag des eingetragenen Zyklus — `null` auf dem Rueckfallweg. */
    zyklusschluss: string | null;
  } | null;
  /**
   * PROJ-102: Eine angekündigte Preisumstellung — `null`, wenn keine ansteht.
   *
   * Der Studierendenpreis endet mit 28. Die Nachricht dazu geht per Mail
   * hinaus; hier steht sie noch einmal, weil eine Mail im Spam landen kann und
   * das Abo selbst nicht lügt.
   */
  preisUmstellung: { alt: number; neu: number; datum: string } | null;
  /**
   * PROJ-111: Gutschein „nur erste Abbuchung". `preis` ist der laufende,
   * rabattierte Betrag, `regulaer` gilt ab der zweiten Abbuchung — ohne Datum,
   * weil es keines gibt.
   */
  introRabatt: { preis: number; regulaer: number } | null;
};

export type SubscriptionCourseOption = { id: string; name: string; runs_until?: string | null };

function formatPrice(price: number): string {
  return price.toLocaleString("de-AT", { style: "currency", currency: "EUR" });
}

function formatDate(date: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/**
 * Dasselbe Datum in der Sprache des Kunden (PROJ-96).
 *
 * `formatDate` oben schreibt immer österreichisch. Für den Stichtag geht das
 * nicht: Er steht im englischen Kundenbereich (PROJ-43), und „09.11.2026" liest
 * dort jemand als 9. November oder als 11. September — bei einer Frist ist das
 * der Unterschied zwischen rechtzeitig und zu spät.
 */
function formatDateInSprache(date: string, locale: string): string {
  return new Date(date + "T00:00:00").toLocaleDateString(locale === "en" ? "en-GB" : "de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function pendingHint(row: MySubscriptionRow): string | null {
  if (!row.pendingStatus || !row.pendingEffectiveDate) return null;
  const date = formatDate(row.pendingEffectiveDate);
  return row.pendingStatus === "paused" ? `Wird pausiert ab ${date}` : `Wird gekündigt ab ${date}`;
}

export function MySubscriptionsSection({
  subscriptions: initialSubscriptions,
  courses,
  flatratePreis,
  angerechnet,
  passStil,
}: {
  subscriptions: MySubscriptionRow[];
  courses: SubscriptionCourseOption[];
  /** PROJ-87: Der Normalpreis aus der Preisliste; `null`, wenn ungepflegt. */
  flatratePreis: number | null;
  /**
   * PROJ-88: Was im laufenden Zyklus tatsächlich bezahlt wurde — über **alle**
   * Kursabos. Die Differenz rechnet dagegen, nicht gegen den Preis eines
   * einzelnen Abos: Wer zwei Kurse einzeln zahlt, hat schon beides bezahlt.
   */
  angerechnet: number;
  /** PROJ-93: Name der Stilrichtung eines laufenden Passes, sonst `null`. */
  passStil: string | null;
}) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const tb = useTranslations("booking");
  // PROJ-9: Kündigen ohne Rückfrage stand direkt neben „Pausieren" — ein
  // Fehlgriff war einen Klick entfernt und die Folge nicht offensichtlich.
  const [kuendigungsZiel, setKuendigungsZiel] = useState<MySubscriptionRow | null>(null);
  // PROJ-80: Beides freiwillig. Leer heißt „keine Angabe" und nicht „Fehler".
  const [grund, setGrund] = useState<string>("");
  const [notiz, setNotiz] = useState<string>("");
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);
  const [error, setError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [switchTarget, setSwitchTarget] = useState<MySubscriptionRow | null>(null);
  const [newCourseId, setNewCourseId] = useState("");

  async function run<T extends { error: string } | { success: true }>(
    subscriptionId: string,
    action: () => Promise<T>
  ): Promise<Exclude<T, { error: string }> | null> {
    setLoadingId(subscriptionId);
    setError(null);
    try {
      const result = await action();
      if ("error" in result) {
        setError(result.error);
        return null;
      }
      return result as Exclude<T, { error: string }>;
    } finally {
      setLoadingId(null);
    }
  }

  async function handlePause(id: string) {
    const result = await run(id, () => pauseSubscription(id));
    if (!result) return;
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, pendingStatus: "paused", pendingEffectiveDate: result.pendingEffectiveDate } : s))
    );
  }

  async function handleCancel(id: string, grundWert: string, notizText: string) {
    const result = await run(id, () => cancelSubscription(id, grundWert || null, notizText || null));
    if (!result) return;
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, pendingStatus: "cancelled", pendingEffectiveDate: result.pendingEffectiveDate } : s))
    );
  }

  async function handleUndo(id: string) {
    const result = await run(id, () => undoPendingSubscriptionChange(id));
    if (!result) return;
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? { ...s, pendingStatus: null, pendingEffectiveDate: null } : s)));
  }

  async function handleReactivate(id: string) {
    const result = await run(id, () => reactivateSubscription(id));
    if (!result) return;
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? { ...s, status: "active" } : s)));
  }

  async function handleUpgrade(row: MySubscriptionRow) {
    const result = await run(row.id, () => requestFlatrateUpgrade(row.id));
    if (!result) return;
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === row.id ? { ...s, upgradeAngefragt: true } : s))
    );
  }

  async function handleUpgradeWithdraw(row: MySubscriptionRow) {
    const result = await run(row.id, () => withdrawFlatrateUpgrade(row.id));
    if (!result) return;
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === row.id ? { ...s, upgradeAngefragt: false } : s))
    );
  }

  async function handleSwitch() {
    if (!switchTarget || !newCourseId) return;
    const result = await run(switchTarget.id, () => switchSubscriptionCourse(switchTarget.id, newCourseId));
    if (!result) return;
    const course = courses.find((c) => c.id === newCourseId);
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === switchTarget.id ? { ...s, courseId: newCourseId, courseName: course?.name ?? s.courseName } : s
      )
    );
    setSwitchTarget(null);
    setNewCourseId("");
  }

  if (subscriptions.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">{t("noSubscription")}</p>;
  }

  return (
    <div className="space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <ul className="space-y-2">
        {subscriptions.map((subscription) => {
          const hint = pendingHint(subscription);
          const isLoading = loadingId === subscription.id;
          const canPauseOrCancel = subscription.status === "active" && !subscription.pendingStatus;
          const canUndo = subscription.pendingStatus !== null;
          const canReactivate = subscription.status === "paused";
          const canSwitch = subscription.courseId !== null && subscription.status !== "cancelled";

          return (
            <li key={subscription.id} className="rounded-md border p-3 text-sm space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{subscription.name}</span>
                <Badge style={{ backgroundColor: subscriptionStatusColor(subscription.status), color: "white" }}>
                  {subscriptionStatusLabel(subscription.status)}
                </Badge>
              </div>
              <p className="text-muted-foreground">
                {subscription.courseName && `${subscription.courseName} · `}
                {subscription.price !== null && formatPrice(subscription.price)}
              </p>
              {/* Wer als Leader oder Follower angemeldet ist, soll es
                  nachlesen können — die Wahl liegt beim Buchen Wochen zurück. */}
              {subscription.danceRole && (
                <Badge variant="secondary">{tb(`danceRoles.${subscription.danceRole}`)}</Badge>
              )}
              {/* PROJ-51: Das Abo ist die Zahlungsbeziehung, der Kurs nur der
                  Ort — deshalb läuft es weiter, wenn der Kurs ausläuft. Damit
                  daraus keine stille Abbuchung für nichts wird, steht der
                  Hinweis direkt über dem Knopf, der ihn auflöst. */}
              {subscription.kursBeendet && (
                <p className="text-sm font-medium text-primary">{t("courseEnded")}</p>
              )}
              {hint && <p className="text-sm font-medium text-amber-600">{hint}</p>}
              {/* PROJ-111: Derselbe Platz, dieselbe Begründung — nur ohne
                  Datum. Wer gleich kündigen will, soll vorher lesen, was ab
                  der zweiten Abbuchung gilt. */}
              {subscription.introRabatt && (
                <p className="text-sm font-medium text-amber-600" data-testid="intro-rabatt">
                  {t("introDiscountNotice", {
                    erste: formatPrice(subscription.introRabatt.preis),
                    regulaer: formatPrice(subscription.introRabatt.regulaer),
                  })}
                </p>
              )}
              {/* PROJ-102: Die Preisumstellung steht über dem Kündigen-Knopf,
                  weil genau der die Antwort darauf ist. */}
              {subscription.preisUmstellung && (
                <p className="text-sm font-medium text-amber-600" data-testid="preisumstellung">
                  {t("priceChangeNotice", {
                    date: formatDateInSprache(subscription.preisUmstellung.datum, locale),
                    alt: formatPrice(subscription.preisUmstellung.alt),
                    neu: formatPrice(subscription.preisUmstellung.neu),
                  })}
                </p>
              )}
              {/* PROJ-96: Gekündigt werden muss bis zum Sonntag der letzten
                  Kurswoche. Eine Frist, die man nicht kennt, ist keine Frist —
                  deshalb steht sie an jedem aktiven Abo und nicht erst im
                  Dialog. Nach Ablauf nennt dieselbe Zeile das Datum, zu dem es
                  jetzt noch wirkt: Das ist die Auskunft, die der Kunde vor dem
                  Klick braucht, nicht danach.

                  PROJ-107: Mit eingetragenem Zyklus gibt es diese Frist nicht
                  mehr. Eine Kündigung bis zum **letzten Tag** des Zyklus wirkt
                  zum Ende dieses Zyklus — entschieden am 2026-11-17. Genannt
                  werden deshalb zwei Daten, und zwar getrennt: der letzte Tag,
                  den das Abo noch abdeckt (`zyklusschluss`), und der erste, den
                  es nicht mehr abdeckt (`wirksamZum`). Beide in einem Satz zu
                  verschmelzen wäre um einen Tag daneben. */}
              {canPauseOrCancel && subscription.kuendigungsfenster && (
                <p
                  className={
                    subscription.kuendigungsfenster.fristAbgelaufen
                      ? "text-sm text-amber-600"
                      : "text-sm text-muted-foreground"
                  }
                  data-testid="kuendigungsfrist"
                >
                  {subscription.kuendigungsfenster.zyklusschluss !== null
                    ? t("cancelCycleEnd", {
                        ende: formatDateInSprache(
                          subscription.kuendigungsfenster.zyklusschluss,
                          locale
                        ),
                        date: formatDateInSprache(
                          subscription.kuendigungsfenster.wirksamZum,
                          locale
                        ),
                      })
                    : subscription.kuendigungsfenster.fristAbgelaufen
                      ? t("cancelDeadlinePassed", {
                        date: formatDateInSprache(
                          subscription.kuendigungsfenster.wirksamZum,
                          locale
                        ),
                      })
                      : t("cancelDeadline", {
                          deadline: formatDateInSprache(
                            subscription.kuendigungsfenster.frist,
                            locale
                          ),
                          date: formatDateInSprache(
                            subscription.kuendigungsfenster.wirksamZum,
                            locale
                          ),
                        })}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {canPauseOrCancel && (
                  <>
                    <Button variant="outline" size="sm" disabled={isLoading} onClick={() => handlePause(subscription.id)}>
                      {t("pauseSub")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isLoading}
                      onClick={() => setKuendigungsZiel(subscription)}
                    >
                      {t("cancelSub")}
                    </Button>
                  </>
                )}
                {canUndo && (
                  <Button variant="outline" size="sm" disabled={isLoading} onClick={() => handleUndo(subscription.id)}>
                    {t("undo")}
                  </Button>
                )}
                {canReactivate && (
                  <Button variant="outline" size="sm" disabled={isLoading} onClick={() => handleReactivate(subscription.id)}>
                    {t("reactivate")}
                  </Button>
                )}
                {canSwitch && (
                  <Button
                    variant={subscription.kursBeendet ? "default" : "outline"}
                    size="sm"
                    disabled={isLoading}
                    onClick={() => {
                      setSwitchTarget(subscription);
                      setNewCourseId("");
                      setError(null);
                    }}
                  >
                    {t("rebook")}
                  </Button>
                )}
              </div>

              {/* PROJ-87: Nach oben geht es selbst, nach unten nicht — ein
                  Downgrade ist eine Vertragsänderung und gehört in ein
                  Gespräch. Der Preis steht hier, damit niemand anfragt, ohne
                  zu wissen, worauf er sich einlässt. */}
              {subscription.upgradeAngefragt ? (
                <div className="rounded-md border border-dashed p-3 text-sm">
                  <p className="font-medium">{t("upgradePending")}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 px-0"
                    disabled={isLoading}
                    onClick={() => handleUpgradeWithdraw(subscription)}
                  >
                    {t("upgradeWithdraw")}
                  </Button>
                </div>
              ) : (
                subscription.upgradeGrund !== null ? (
                  <p className="text-sm text-muted-foreground">
                    {subscription.upgradeGrund === "pass"
                      ? t("upgradeBlocked.pass", { style: passStil ?? "" })
                      : t(`upgradeBlocked.${subscription.upgradeGrund}`)}
                  </p>
                ) : subscription.upgradeMoeglich &&
                  flatratePreis !== null && (
                  <div className="rounded-md border border-dashed p-3 text-sm">
                    <p className="font-medium">{t("upgradeTitle")}</p>
                    <p className="text-muted-foreground">
                      {subscription.zyklusWirdAbgebucht
                        ? t("upgradeBodyOhneDifferenz", { price: formatPrice(flatratePreis) })
                        : t("upgradeBody", {
                            price: formatPrice(flatratePreis),
                            diff: formatPrice(
                              vorgeschlageneDifferenz({
                                preis: flatratePreis,
                                angerechnet,
                                zyklusWirdAbgebucht: subscription.zyklusWirdAbgebucht,
                              })
                            ),
                          })}
                    </p>
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={isLoading}
                      onClick={() => handleUpgrade(subscription)}
                    >
                      {t("upgradeAsk")}
                    </Button>
                  </div>
                )
              )}
            </li>
          );
        })}
      </ul>

      <Dialog open={switchTarget !== null} onOpenChange={(open) => !open && setSwitchTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Umbuchen</DialogTitle>
          </DialogHeader>
          <div className="space-y-1">
            <Select value={newCourseId} onValueChange={setNewCourseId}>
              <SelectTrigger>
                <SelectValue placeholder={t("newCourse")} />
              </SelectTrigger>
              <SelectContent>
                {courses
                  .filter((c) => c.id !== switchTarget?.courseId)
                  .map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button disabled={!newCourseId || loadingId === switchTarget?.id} onClick={handleSwitch}>
              {t("confirmRebook")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Kündigen ist die einzige Aktion hier, die man nicht sofort bemerkt und
          die Geld kostet, wenn sie ungewollt passiert. Der Text sagt deshalb
          beides: was jetzt geschieht — und dass es umkehrbar ist. */}
      <AlertDialog
        open={kuendigungsZiel !== null}
        onOpenChange={(offen) => {
          if (offen) return;
          setKuendigungsZiel(null);
          setGrund("");
          setNotiz("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("cancelSubConfirmTitle")}</AlertDialogTitle>
            {/* PROJ-96: Dasselbe Datum wie in der Zeile am Abo. Ohne Datum
                sagte dieser Text „zum Ende des aktuellen Zyklus" — und nach
                Ablauf der Frist ist das genau der Zyklus, der **nicht** mehr
                gemeint ist. Fehlt die Rechnung, bleibt es beim alten Satz.

                PROJ-107 (2026-12-11): Hier gehört der letzte Tag hin, den das
                Abo noch abdeckt — der Satz sagt „läuft bis … und endet dann“.
                `wirksamZum` ist aber der **erste** Tag, den es nicht mehr
                abdeckt; eingesetzt stand das Ende einen Tag zu spät. Mit
                eingetragenem Zyklus ist der letzte Tag der Zyklusschluss, auf
                dem Rückfallweg der Tag vor dem Wirksamwerden. */}
            <AlertDialogDescription>
              {kuendigungsZiel?.kuendigungsfenster
                ? t("cancelSubConfirmBodyDatum", {
                    date: formatDateInSprache(
                      kuendigungsZiel.kuendigungsfenster.zyklusschluss ??
                        tagDavor(kuendigungsZiel.kuendigungsfenster.wirksamZum),
                      locale
                    ),
                  })
                : t("cancelSubConfirmBody")}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* PROJ-80: Freiwillig, und das steht auch so da. Ein Pflichtfeld
              würde das Kündigen schwerer machen als das Abschließen. */}
          <div className="space-y-3">
            <p className="text-sm font-medium">{t("cancelReasonQuestion")}</p>
            <RadioGroup value={grund} onValueChange={setGrund} className="gap-2">
              {KUENDIGUNGSGRUENDE.map((g) => (
                <div key={g.wert} className="flex items-center gap-2">
                  <RadioGroupItem value={g.wert} id={`grund-${g.wert}`} />
                  <Label htmlFor={`grund-${g.wert}`} className="text-sm font-normal">
                    {grundLabel(g.wert, locale)}
                  </Label>
                </div>
              ))}
            </RadioGroup>
            <Textarea
              value={notiz}
              onChange={(e) => setNotiz(e.target.value)}
              placeholder={t("cancelReasonNote")}
              rows={2}
              className="text-sm"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loadingId === kuendigungsZiel?.id}>
              {t("keep")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={loadingId === kuendigungsZiel?.id}
              onClick={() => {
                const ziel = kuendigungsZiel;
                const gewaehlt = grund;
                const text = notiz;
                setKuendigungsZiel(null);
                setGrund("");
                setNotiz("");
                if (ziel) handleCancel(ziel.id, gewaehlt, text);
              }}
            >
              {t("cancelSubConfirmAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
