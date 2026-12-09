"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createBooking, rebookBooking } from "@/lib/actions/booking";
import { checkCouponCode, type CouponCheckResult } from "@/lib/actions/coupons";
import { joinWaitlist } from "@/lib/actions/waitlist";
import { StudentenpreisWahl } from "@/components/booking/studentenpreis-wahl";
import {
  referralSourceOptions,
  danceRoleOptions,
  type DesiredPlan,
  type DanceRole,
} from "@/lib/constants/booking";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { PlanPriceTiles } from "@/components/booking/plan-price-tiles";
import { useLocale, useTranslations } from "next-intl";
import { buchungsHindernis } from "@/lib/bookings/hindernis";
import type { ProbestundenStand } from "@/lib/bookings/probestunde";
import { VORSCHAU_TAGE } from "@/lib/scheduling/kursanzeige";
import { formatPrice, planPrice, type StudioPricing } from "@/lib/pricing";
import { rabattierterPreis } from "@/lib/bookings/stapel";
import { TermsConsent } from "@/components/booking/terms-consent";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("de-AT", { weekday: "short", day: "2-digit", month: "2-digit" });
}

/** Das Kursende (PROJ-51) — mit Jahr, und in der Sprache des Lesers. */
function formatEnddatum(date: string, locale: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : "de-AT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Läuft dieser Kurs so bald aus, dass es beim Buchen dazugehört?
 *
 * Derselbe Horizont wie im Stundenplan: Ein Ende in vier Monaten sagt bei
 * einem Monatsabo nichts, eines in zehn Tagen alles.
 */
function laeuftBaldAus(runsUntil: string | null): boolean {
  if (!runsUntil) return false;
  const grenze = new Date();
  grenze.setDate(grenze.getDate() + VORSCHAU_TAGE);
  return runsUntil <= grenze.toLocaleDateString("en-CA", { timeZone: "Europe/Vienna" });
}

export type BookingDialogCourse = {
  id: string;
  name: string;
  entryDates: string[];
  nextOccurrenceDates: string[];
  hasOpenRegularBooking: boolean;
  /** Fix zu PROJ-8: schon eingeschrieben — eine zweite Anmeldung hieße doppelter Einzug. */
  hasActiveSubscription: boolean;
  /** PROJ-50/93: Ein kursloses Abo deckt diesen Kurs. Der Dialog nutzt es
   *  nicht — die Aufrufer entscheiden damit, ob sie ihn überhaupt anbieten. */
  hasFlatrate?: boolean;
  /** Eigener Preis dieses Kurses; `null` heißt „Standardpreis gilt" (PROJ-41). */
  price: number | null;
  isFull: boolean;
  isOnWaitlist: boolean;
  prerequisiteNote: string | null;
  /**
   * PROJ-51: Wann dieser Kurs ausläuft — `null` heißt unbefristet.
   *
   * Pflichtangabe, nicht optional: Sonst bleibt sie genau so lange gesetzt,
   * bis ein Aufrufer sie vergisst — und dann bucht jemand einen Kurs, der in
   * zehn Tagen vorbei ist, ohne es zu erfahren.
   */
  runsUntil: string | null;
  roleQueryEnabled: boolean;
  /**
   * PROJ-93: Die Stilrichtung dieses Kurses und ihre Passpreise.
   *
   * Beides zusammen entscheidet, ob es die Pass-Kachel gibt: ohne
   * Stilrichtung oder ohne Preis daran kein Pass. Pflichtangaben, nicht
   * optional — sonst fehlte der Pass genau dort, wo ein Aufrufer sie vergisst,
   * und niemandem fiele es auf.
   */
  danceStyleName: string | null;
  passPrice: number | null;
  passStudentPrice: number | null;
};

export function BookingDialog({
  open,
  onOpenChange,
  course,
  hasMandate,
  hasReferralSource,
  pricing,
  probestunde,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: BookingDialogCourse;
  hasMandate: boolean;
  hasReferralSource: boolean;
  pricing: StudioPricing;
  /**
   * PROJ-52: Jeder Kunde bekommt genau eine Probestunde. Der Stand gehört zum
   * Kunden, nicht zum Kurs — deshalb steht er hier neben `hasMandate` und
   * nicht in `BookingDialogCourse`.
   */
  probestunde: ProbestundenStand;
}) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const router = useRouter();
  const endetBald = laeuftBaldAus(course.runsUntil);
  const defaultTab =
    course.entryDates.length > 0 ? "regular" : course.nextOccurrenceDates.length > 0 ? "trial" : "dropin";
  const [tab, setTab] = useState(defaultTab);
  const [regularDate, setRegularDate] = useState("");
  const [desiredPlan, setDesiredPlan] = useState<DesiredPlan | "">("");
  const [note, setNote] = useState("");
  const [trialDate, setTrialDate] = useState("");
  const [dropinDate, setDropinDate] = useState("");
  const [wantsStudentPrice, setWantsStudentPrice] = useState(false);
  const [referralSource, setReferralSource] = useState("");
  const [prerequisiteConfirmed, setPrerequisiteConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [danceRole, setDanceRole] = useState<DanceRole | "">("");
  const [roleImbalance, setRoleImbalance] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponStatus, setCouponStatus] = useState<CouponCheckResult | null>(null);
  const [couponChecking, setCouponChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Debounced validity hint for the coupon field (PROJ-15): purely advisory —
  // an invalid code never blocks submitting, it just shows an inline error so
  // the customer can fix a typo before sending the request.
  useEffect(() => {
    const trimmed = couponCode.trim();
    if (!trimmed) {
      setCouponStatus(null);
      setCouponChecking(false);
      return;
    }
    setCouponChecking(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await checkCouponCode(trimmed);
      if (cancelled) return;
      setCouponStatus(result);
      setCouponChecking(false);
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [couponCode]);

  const dropinPrice = wantsStudentPrice ? pricing.dropin.student : pricing.dropin.normal;

  // PROJ-111: Senkt der Code den Beitrag dauerhaft oder nur die erste
  // Abbuchung? Der Kunde muss das vor dem Absenden lesen koennen — sonst
  // ueberrascht ihn die zweite Abbuchung. Steht der Tarif schon fest, nennt
  // der Hinweis beide Betraege; sonst wenigstens die Regel.
  const gutscheinHinweis = (() => {
    if (!couponStatus?.valid || couponStatus.kind !== "coupon") return null;

    if (couponStatus.scope === "permanent") {
      return couponStatus.discountType === "percent"
        ? t("couponValidPercent", { betrag: couponStatus.discountAmount })
        : t("couponValidFixed", { betrag: formatPrice(couponStatus.discountAmount, locale) });
    }

    const grundpreis = desiredPlan
      ? planPrice(pricing, desiredPlan, {
          coursePrice: course.price,
          student: wantsStudentPrice,
          passPrice: course.passPrice,
          passStudentPrice: course.passStudentPrice,
        })
      : null;

    if (grundpreis !== null) {
      return t("couponFirstChargeAmounts", {
        erste: formatPrice(rabattierterPreis(grundpreis, couponStatus), locale),
        regulaer: formatPrice(grundpreis, locale),
      });
    }

    return couponStatus.discountType === "percent"
      ? t("couponFirstChargePercent", { betrag: couponStatus.discountAmount })
      : t("couponFirstChargeFixed", { betrag: formatPrice(couponStatus.discountAmount, locale) });
  })();

  const showWaitlistForm =
    tab === "regular" &&
    (course.isFull || roleImbalance) &&
    !course.isOnWaitlist &&
    !course.hasOpenRegularBooking &&
    !course.hasActiveSubscription &&
    hasMandate;

  // PROJ-30: Die Rollenwahl ist Pflicht, aber nur wo der Kurs sie überhaupt
  // abfragt — bei allen anderen gäbe es nichts zu wählen.
  const roleMissing = course.roleQueryEnabled && !danceRole;

  // Eine Quelle für „darf abgeschickt werden" und für „warum nicht": Der Knopf
  // war ausgegraut, ohne dass irgendwo stand, woran es liegt.
  const hindernis = buchungsHindernis({
    art: tab as "regular" | "trial" | "dropin",
    terminGewaehlt: tab === "regular" ? !!regularDate : tab === "trial" ? !!trialDate : !!dropinDate,
    aboArtGewaehlt: !!desiredPlan,
    rolleFehlt: roleMissing,
    vorkenntnisseOffen: !!course.prerequisiteNote && !prerequisiteConfirmed,
    herkunftFehlt: !hasReferralSource && !referralSource,
    agbAkzeptiert: termsAccepted,
    hatMandat: hasMandate,
    bereitsAngefragt: course.hasOpenRegularBooking,
    bereitsEingeschrieben: course.hasActiveSubscription,
    aufWarteliste: course.isOnWaitlist,
    probestundeVerbraucht: probestunde.art === "verbraucht",
  });
  const canSubmit = hindernis === null;

  // „blockedTermin", „blockedAgb", … — der Schlüssel folgt dem Hindernis.
  const hindernisText = hindernis
    ? t(`blocked${hindernis.charAt(0).toUpperCase()}${hindernis.slice(1)}` as never)
    : null;

  // PROJ-52: Steht die Probestunde schon, führt der Knopf nicht in eine zweite
  // Buchung, sondern verschiebt die bestehende — auf diesen Kurs oder auf einen
  // anderen Termin.
  const verschiebtProbestunde = tab === "trial" && probestunde.art === "offen";

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    try {
      if (verschiebtProbestunde && probestunde.art === "offen") {
        const result = await rebookBooking(
          probestunde.buchungId,
          trialDate,
          termsAccepted,
          course.id,
          prerequisiteConfirmed
        );
        if ("error" in result) {
          setError(result.error);
          return;
        }
        toast.success(t("toastTrialRebooked"));
        onOpenChange(false);
        router.refresh();
        return;
      }

      if (showWaitlistForm) {
        const formData = new FormData();
        formData.set("course_id", course.id);
        formData.set("chosen_date", regularDate);
        formData.set("desired_plan", desiredPlan);
        formData.set("dance_role", danceRole);
        formData.set("terms_accepted", String(termsAccepted));

        const result = await joinWaitlist(formData);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        if ("needsMandate" in result) {
          setError(t("errMandate"));
          return;
        }

        toast.success(t("toastWaitlist"));
        onOpenChange(false);
        router.refresh();
        return;
      }

      const formData = new FormData();
      formData.set("course_id", course.id);
      formData.set("type", tab);
      formData.set("referral_source", referralSource);
      formData.set("prerequisite_confirmed", String(prerequisiteConfirmed));
      formData.set("terms_accepted", String(termsAccepted));

      // Für alle drei Arten: Der Kurs fragt die Rolle ab oder nicht — das
      // hängt am Kurs, nicht an der Buchungsart.
      formData.set("dance_role", danceRole);

      if (tab === "regular") {
        formData.set("chosen_date", regularDate);
        formData.set("desired_plan", desiredPlan);
        formData.set("note", note);
        formData.set("coupon_code", couponCode.trim());
        formData.set("wants_student_price", String(wantsStudentPrice));
      } else if (tab === "trial") {
        formData.set("chosen_date", trialDate);
      } else {
        formData.set("chosen_date", dropinDate);
        formData.set("wants_student_price", String(wantsStudentPrice));
      }

      const result = await createBooking(formData);

      if ("error" in result) {
        setError(result.error);
        return;
      }
      if ("needsMandate" in result) {
        setError(t("errMandate"));
        return;
      }
      if ("full" in result) {
        setError(t("errFull"));
        router.refresh();
        return;
      }
      if ("roleImbalance" in result) {
        setRoleImbalance(true);
        setError(
          t("errRole")
        );
        return;
      }

      toast.success(
        result.booking.status === "confirmed" ? t("toastConfirmed") : t("toastReceived")
      );
      onOpenChange(false);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{course.name}</DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* PROJ-51: Vor der Auswahl, nicht darunter — wer bucht, soll wissen,
            worauf er sich einlässt, bevor er einen Tarif anklickt. Derselbe
            Horizont wie im Stundenplan: Ein Ende in vier Monaten sagt bei
            einem Monatsabo nichts, eines in zehn Tagen alles.
            
            Der Satz hier gilt für alle drei Reiter und spricht deshalb nur vom
            Kurs. Was mit dem *Abo* danach passiert, steht im Reiter
            „Anmeldung" — bei Probestunde und Drop-in gibt es keines
            (QA 2026-09-11, BUG-4). */}
        {endetBald && (
          <Alert>
            <AlertDescription>
              {t("courseEndsSoon", { date: formatEnddatum(course.runsUntil!, locale) })}
            </AlertDescription>
          </Alert>
        )}

        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList className="w-full">
            <TabsTrigger value="regular" className="flex-1">
              {t("tabRegular")}
            </TabsTrigger>
            <TabsTrigger value="trial" className="flex-1">
              {t("tabTrial")}
            </TabsTrigger>
            <TabsTrigger value="dropin" className="flex-1">
              {t("tabDropin")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="regular" className="space-y-3 pt-2">
            {endetBald && (
              <p className="text-sm text-muted-foreground">{t("courseEndsSoonSubscription")}</p>
            )}
            {course.hasActiveSubscription ? (
              <Alert>
                <AlertDescription>
                  {t("alreadyEnrolled")}
                </AlertDescription>
              </Alert>
            ) : course.hasOpenRegularBooking ? (
              <Alert>
                <AlertDescription>{t("alreadyBooked")}</AlertDescription>
              </Alert>
            ) : course.isOnWaitlist ? (
              <Alert>
                <AlertDescription>
                  {t("alreadyOnWaitlist")}
                </AlertDescription>
              </Alert>
            ) : !hasMandate ? (
              <Alert>
                <AlertDescription>
                  {t("needsMandate")}{" "}
                  <Link href="/profil" className="underline">
                    {t("addMandate")}
                  </Link>
                </AlertDescription>
              </Alert>
            ) : course.entryDates.length === 0 ? (
              <Alert>
                <AlertDescription>{t("noEntryDates")}</AlertDescription>
              </Alert>
            ) : (
              <>
                {course.isFull && (
                  <Alert>
                    <AlertDescription>
                      {t("courseFull")}
                    </AlertDescription>
                  </Alert>
                )}
                <div className="space-y-1">
                  <Label>{t("entryDate")}</Label>
                  <Select value={regularDate} onValueChange={setRegularDate}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("choose")} />
                    </SelectTrigger>
                    <SelectContent>
                      {course.entryDates.map((date) => (
                        <SelectItem key={date} value={date}>
                          {formatDate(date)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("planType")}</Label>
                  <PlanPriceTiles
                    pricing={pricing}
                    coursePrice={course.price}
                    student={wantsStudentPrice}
                    danceStyleName={course.danceStyleName}
                    passPrice={course.passPrice}
                    passStudentPrice={course.passStudentPrice}
                    value={desiredPlan}
                    onChange={setDesiredPlan}
                  />
                  <StudentenpreisWahl
                    id="wants-student-price-regular"
                    checked={wantsStudentPrice}
                    onChange={setWantsStudentPrice}
                  />
                </div>
                {!course.isFull && !roleImbalance && (
                  <>
                    <div className="space-y-1">
                      <Label htmlFor="booking-note">{t("note")}</Label>
                      <Textarea id="booking-note" value={note} onChange={(e) => setNote(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="booking-coupon">{t("couponCode")}</Label>
                      <Input
                        id="booking-coupon"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder={t("couponPlaceholder")}
                      />
                      {couponChecking ? (
                        <p className="text-xs text-muted-foreground">{t("couponChecking")}</p>
                      ) : couponStatus?.valid && couponStatus.kind === "referral" ? (
                        <p className="text-xs text-emerald-600">
                          {t("referralValid", { betrag: formatPrice(couponStatus.creditAmount, locale) })}
                        </p>
                      ) : gutscheinHinweis ? (
                        <p className="text-xs text-emerald-600" data-testid="gutschein-hinweis">
                          {gutscheinHinweis}
                        </p>
                      ) : couponStatus?.valid === false && couponStatus.rateLimited ? (
                        <p className="text-xs text-destructive">{t("couponRateLimited")}</p>
                      ) : couponStatus ? (
                        <p className="text-xs text-destructive">{t("couponInvalid")}</p>
                      ) : null}
                    </div>
                  </>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="trial" className="space-y-3 pt-2">
            {/* PROJ-52: Drei Zustände, drei verschiedene Dinge zu tun. Ein
                gesperrter Knopf ohne Erklärung lässt den Kunden den Fehler bei
                sich suchen. */}
            {probestunde.art === "verbraucht" && (
              <Alert>
                <AlertDescription>
                  {t("trialUsedUp", { date: formatEnddatum(probestunde.datum, locale) })}
                </AlertDescription>
              </Alert>
            )}
            {probestunde.art === "offen" && (
              <Alert>
                <AlertDescription>
                  {probestunde.kursId === course.id
                    ? t("trialPendingSameCourse", {
                        date: formatEnddatum(probestunde.datum, locale),
                      })
                    : t("trialPendingOtherCourse", {
                        date: formatEnddatum(probestunde.datum, locale),
                        course: probestunde.kursName,
                      })}
                </AlertDescription>
              </Alert>
            )}
            {probestunde.art === "verbraucht" ? null : course.nextOccurrenceDates.length === 0 ? (
              <Alert>
                <AlertDescription>{t("noWeeklySlot")}</AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-1">
                <Label>{t("date")}</Label>
                <Select value={trialDate} onValueChange={setTrialDate}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("choose")} />
                  </SelectTrigger>
                  <SelectContent>
                    {course.nextOccurrenceDates.map((date) => (
                      <SelectItem key={date} value={date}>
                        {formatDate(date)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{t("trialFree")}</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="dropin" className="space-y-3 pt-2">
            {course.nextOccurrenceDates.length === 0 ? (
              <Alert>
                <AlertDescription>{t("noWeeklySlot")}</AlertDescription>
              </Alert>
            ) : (
              <>
                <div className="space-y-1">
                  <Label>Termin</Label>
                  <Select value={dropinDate} onValueChange={setDropinDate}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("choose")} />
                    </SelectTrigger>
                    <SelectContent>
                      {course.nextOccurrenceDates.map((date) => (
                        <SelectItem key={date} value={date}>
                          {formatDate(date)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <StudentenpreisWahl
                  id="wants-student-price"
                  checked={wantsStudentPrice}
                  onChange={setWantsStudentPrice}
                />
                <p className="text-sm font-medium">{t("dropinOnSite", { price: formatPrice(dropinPrice, locale) })}</p>
              </>
            )}
          </TabsContent>
        </Tabs>

        {/* Die Rollenwahl gilt für jede Art der Buchung und steht deshalb
            **unter** den Reitern, nicht in einem davon.

            Vorher steckte sie im Reiter „Anmeldung", und zwar in dem Zweig,
            der nur erscheint, wenn dort auch gebucht werden kann. Der Knopf
            war aber auf allen Reitern gesperrt, solange keine Rolle gewählt
            war. Wer eine Probestunde wollte, musste also erst in den anderen
            Reiter — und ein Kunde ohne SEPA-Mandat sah dort nur den
            Mandatshinweis: Für ihn war die Probestunde gar nicht buchbar.
            Ausgerechnet für den Menschen, für den eine Probestunde gedacht
            ist. Gemeldet aus dem Betrieb am 2026-09-12. */}
        {course.roleQueryEnabled && (
          <div className="space-y-2 border-t pt-4">
            <Label>{t("danceRole")}</Label>
            <RadioGroup
              value={danceRole}
              onValueChange={(v) => {
                setDanceRole(v as DanceRole);
                setRoleImbalance(false);
              }}
            >
              {danceRoleOptions.map((option) => (
                <div key={option.value} className="flex items-center gap-2">
                  <RadioGroupItem value={option.value} id={`role-${option.value}`} />
                  <Label htmlFor={`role-${option.value}`} className="font-normal">
                    {t(`danceRoles.${option.value}`)}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>
        )}

        {course.prerequisiteNote && (
          <div className="space-y-2 pt-2 border-t">
            <Alert>
              <AlertDescription>{course.prerequisiteNote}</AlertDescription>
            </Alert>
            <div className="flex items-center gap-2">
              <Checkbox
                id="prerequisite-confirmed"
                checked={prerequisiteConfirmed}
                onCheckedChange={(checked) => setPrerequisiteConfirmed(checked === true)}
              />
              <Label htmlFor="prerequisite-confirmed" className="font-normal">
                {t("prerequisiteConfirm")}
              </Label>
            </div>
          </div>
        )}

        {!hasReferralSource && (
          <div className="space-y-1 pt-2 border-t">
            <Label>{t("referralQuestion")}</Label>
            <Select value={referralSource} onValueChange={setReferralSource}>
              <SelectTrigger>
                <SelectValue placeholder={t("choose")} />
              </SelectTrigger>
              <SelectContent>
                {/* Die Beschriftungen kommen aus den Sprachdateien, nicht aus
                    den Konstanten: Dort standen sie fest auf Deutsch und
                    blieben es auch auf der englischen Seite. */}
                {referralSourceOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {t(`referralSource.${option.value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <TermsConsent checked={termsAccepted} onCheckedChange={setTermsAccepted} id="terms-accepted-booking" />

        <DialogFooter className="flex-col items-stretch gap-2 sm:flex-col sm:items-stretch">
          {hindernisText && !showWaitlistForm && (
            <p className="text-xs text-muted-foreground text-left">{hindernisText}</p>
          )}
          <Button disabled={loading || !canSubmit} onClick={handleSubmit}>
            {loading
              ? t("submitting")
              : verschiebtProbestunde
                ? t("trialRebookSubmit")
                : showWaitlistForm
                ? // Ein Wartelisten-Eintrag verpflichtet zu nichts — hier wäre
                  // "verbindlich buchen" schlicht falsch.
                  t("submitWaitlist")
                : t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
