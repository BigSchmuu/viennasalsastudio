"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { changeEmailSchema, type ChangeEmailInput } from "@/lib/validations/auth";
import { emailAendern } from "@/lib/actions/email-aendern";
import { PasswordInput } from "@/components/auth/password-input";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { AuthSubmitButton } from "@/components/auth/auth-submit-button";
import { fehlertext } from "@/lib/auth/fehler";

const LEER = { email: "", currentPassword: "" };

type Props = {
  /** Die Adresse, mit der man sich heute anmeldet. */
  adresse: string;
  /**
   * Die angeforderte Adresse, solange noch eine Bestätigung aussteht — aus
   * `user.new_email`. `null`, wenn nichts offen ist.
   */
  angefordert: string | null;
};

/**
 * Die eigene E-Mail-Adresse ändern (PROJ-113).
 *
 * Für jedes Konto, wie das Passwortformular daneben: An dieser Adresse hängen
 * Anmeldung, Rechnungen und jede Benachrichtigung, und bisher konnte sie
 * niemand ändern — der Kunde nicht und die Verwaltung auch nicht.
 *
 * DAS AKTUELLE PASSWORT STEHT NICHT ZUR ZIERDE IM FORMULAR. Wer die
 * Anmeldeadresse tauscht, lässt sich danach selbst ein Passwort zuschicken; an
 * einem offenen Browser wäre das der kürzeste Weg zur Kontoübernahme. Geprüft
 * wird es serverseitig (lib/actions/email-aendern.ts) — dieses Feld ist nur die
 * Eingabe dazu.
 *
 * WAS NACH DEM ABSENDEN STEHT, KOMMT VON DER SEITE, NICHT AUS DIESEM ZUSTAND.
 * Die angeforderte Adresse liest das Profil aus `user.new_email`, und die
 * Aktion lässt die Seite neu rendern. Sie hier zusätzlich in `useState` zu
 * halten hieße, zwei Antworten auf dieselbe Frage zu pflegen — und die aus dem
 * Zustand wäre nach dem nächsten Laden die veraltete.
 */
export function EmailAendern({ adresse, angefordert }: Props) {
  const t = useTranslations("auth");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [erfolg, setErfolg] = useState(false);

  const form = useForm<ChangeEmailInput>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: LEER,
  });

  // Ein Weg für beide Auslöser, onSubmit und `action` — warum, steht in
  // register-form.tsx.
  async function absenden(formData: FormData) {
    setLoading(true);
    setFormError(null);
    setErfolg(false);
    try {
      const result = await emailAendern(formData);

      if ("error" in result) {
        setFormError(fehlertext(t, result.error));
        return;
      }

      // Die Felder leeren — das Passwort gehört nach dem Absenden nicht mehr
      // im Formular zu stehen.
      form.reset(LEER);
      setErfolg(true);
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(values: ChangeEmailInput) {
    const formData = new FormData();
    formData.set("email", values.email);
    formData.set("currentPassword", values.currentPassword);
    await absenden(formData);
  }

  return (
    <Form {...form}>
      <form
        action={absenden}
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <div className="rounded-md border p-3 text-sm space-y-1" data-testid="email-aktuell">
          <p className="text-muted-foreground">{t("currentEmail")}</p>
          <p className="font-medium break-all">{adresse}</p>
        </div>

        {/* Steht auch ohne das Erfolgs-Kästchen da: Nach dem nächsten Laden der
            Seite ist der Zustand weg, die Anforderung aber noch offen. */}
        {angefordert && (
          <Alert data-testid="email-angefordert">
            <AlertDescription className="space-y-1">
              <span className="block font-medium break-all">
                {t("emailChangePending", { adresse: angefordert })}
              </span>
              <span className="block">{t("emailChangePendingHint")}</span>
            </AlertDescription>
          </Alert>
        )}

        {formError && (
          <Alert variant="destructive" data-testid="email-fehler">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        {erfolg && (
          <Alert data-testid="email-bestaetigung-unterwegs">
            <AlertDescription>{t("emailChangeRequested")}</AlertDescription>
          </Alert>
        )}

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("newEmail")}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder={t("emailPlaceholder")}
                  {...field}
                />
              </FormControl>
              <AuthFormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="currentPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("currentPassword")}</FormLabel>
              <FormControl>
                <PasswordInput autoComplete="current-password" {...field} />
              </FormControl>
              <FormDescription>{t("emailChangePasswordHint")}</FormDescription>
              <AuthFormMessage />
            </FormItem>
          )}
        />

        <AuthSubmitButton loading={loading} loadingText={t("savingEmail")}>
          {t("saveEmail")}
        </AuthSubmitButton>
      </form>
    </Form>
  );
}
