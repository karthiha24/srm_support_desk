"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AI_PROVIDER_NAMES,
  DEFAULT_AI_ADDRESSES,
  isAiProviderName,
  isHttpsAddress,
  type AiProviderName,
  type AiProviderSummary,
} from "@/lib/ai";

const fieldStyles =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

const primaryButtonStyles =
  "inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonStyles =
  "inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60";

function getErrorMessage(data: unknown, fallback: string): string {
  if (data !== null && typeof data === "object" && "error" in data) {
    const message = (data as { error?: unknown }).error;
    if (typeof message === "string" && message.trim() !== "") {
      return message;
    }
  }
  return fallback;
}

export default function SettingsPage() {
  const [providers, setProviders] = useState<AiProviderSummary[]>([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(true);
  const [providersError, setProvidersError] = useState("");

  const [providerName, setProviderName] =
    useState<AiProviderName>("Victopia");
  const [address, setAddress] = useState(
    DEFAULT_AI_ADDRESSES.Victopia,
  );
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");

  const [isChecking, setIsChecking] = useState(false);
  const [checkMessage, setCheckMessage] = useState("");
  const [checkError, setCheckError] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProviders() {
      try {
        const response = await fetch("/api/ai/providers", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data: AiProviderSummary[] = await response.json();

        if (!cancelled) {
          setProviders(Array.isArray(data) ? data : []);
          setProvidersError("");
        }
      } catch (error) {
        console.error("Failed to load AI providers:", error);

        if (!cancelled) {
          setProvidersError(
            "Could not load saved AI settings. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingProviders(false);
        }
      }
    }

    loadProviders();

    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshProviders() {
    const response = await fetch("/api/ai/providers", {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const data: AiProviderSummary[] = await response.json();
    setProviders(Array.isArray(data) ? data : []);
    setProvidersError("");
  }

  function handleProviderChange(value: string) {
    const next = isAiProviderName(value) ? value : "Victopia";
    setProviderName(next);
    setAddress(
      next === "Other" ? "" : DEFAULT_AI_ADDRESSES[next],
    );
    setModels([]);
    setModel("");
    setCheckMessage("");
    setCheckError("");
    setSaveMessage("");
    setSaveError("");
  }

  async function handleCheckKey() {
    setCheckMessage("");
    setCheckError("");
    setSaveMessage("");
    setSaveError("");

    if (!isHttpsAddress(address)) {
      setCheckError("The address must start with https://.");
      return;
    }

    if (apiKey.trim() === "") {
      setCheckError("Please paste an API key.");
      return;
    }

    setIsChecking(true);

    try {
      const response = await fetch("/api/ai/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: address.trim(),
          apiKey: apiKey.trim(),
        }),
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setModels([]);
        setModel("");
        setCheckError(
          getErrorMessage(
            data,
            "Could not check the key. Please try again.",
          ),
        );
        return;
      }

      const rawModels =
        data !== null &&
        typeof data === "object" &&
        Array.isArray((data as { models?: unknown }).models)
          ? ((data as { models: unknown[] }).models)
          : [];

      const modelNames = rawModels.filter(
        (item): item is string =>
          typeof item === "string" && item.trim() !== "",
      );

      setModels(modelNames);
      setModel(modelNames[0] ?? "");

      if (modelNames.length === 0) {
        setCheckError(
          "The key worked, but the provider did not list any models.",
        );
      } else {
        setCheckMessage("Key works. Choose a model below.");
      }
    } catch (error) {
      console.error("Failed to check AI key:", error);
      setCheckError("Could not check the key. Please try again.");
    } finally {
      setIsChecking(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveMessage("");
    setSaveError("");

    if (!isHttpsAddress(address)) {
      setSaveError("The address must start with https://.");
      return;
    }

    if (apiKey.trim() === "") {
      setSaveError("Please paste an API key.");
      return;
    }

    if (model === "") {
      setSaveError("Please check the key and choose a model.");
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: providerName,
          address: address.trim(),
          model,
          apiKey: apiKey.trim(),
        }),
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setSaveError(
          getErrorMessage(
            data,
            "Could not save the provider. Please try again.",
          ),
        );
        return;
      }

      setApiKey("");
      setSaveMessage("Provider saved.");
      await refreshProviders();
    } catch (error) {
      console.error("Failed to save AI provider:", error);
      setSaveError("Could not save the provider. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUse(name: string) {
    setActionError("");
    setSaveMessage("");
    setBusyAction(`use:${name}`);

    try {
      const response = await fetch("/api/ai/providers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setActionError(
          getErrorMessage(
            data,
            "Could not turn on this provider. Please try again.",
          ),
        );
        return;
      }

      await refreshProviders();
    } catch (error) {
      console.error("Failed to use AI provider:", error);
      setActionError("Could not turn on this provider. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTurnOff() {
    setActionError("");
    setSaveMessage("");
    setBusyAction("off");

    try {
      const response = await fetch("/api/ai/providers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: null }),
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setActionError(
          getErrorMessage(
            data,
            "Could not turn AI off. Please try again.",
          ),
        );
        return;
      }

      await refreshProviders();
    } catch (error) {
      console.error("Failed to turn AI off:", error);
      setActionError("Could not turn AI off. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRemove(name: string) {
    setActionError("");
    setSaveMessage("");
    setBusyAction(`remove:${name}`);

    try {
      const response = await fetch(
        `/api/ai/providers?name=${encodeURIComponent(name)}`,
        { method: "DELETE" },
      );

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setActionError(
          getErrorMessage(
            data,
            "Could not remove the provider. Please try again.",
          ),
        );
        return;
      }

      await refreshProviders();
    } catch (error) {
      console.error("Failed to remove AI provider:", error);
      setActionError("Could not remove the provider. Please try again.");
    } finally {
      setBusyAction(null);
    }
  }

  const hasActiveProvider = providers.some((provider) => provider.active);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Link
        href="/"
        className="inline-flex text-sm font-medium text-blue-700 hover:text-blue-900 hover:underline"
      >
        Back to list
      </Link>

      <header className="mt-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          AI Settings
        </h1>
        <p className="mt-1 text-slate-600">
          Choose the AI provider used for ticket priority suggestions.
        </p>
      </header>

      <section
        aria-label="Saved AI providers"
        className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Saved providers
          </h2>
          <button
            type="button"
            onClick={handleTurnOff}
            disabled={busyAction !== null || !hasActiveProvider}
            className={secondaryButtonStyles}
          >
            Turn AI off
          </button>
        </div>

        <div className="px-6 py-5">
          {providersError && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {providersError}
            </p>
          )}

          {actionError && (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {actionError}
            </p>
          )}

          {isLoadingProviders ? (
            <p className="text-sm text-slate-500">Loading saved providers...</p>
          ) : providers.length === 0 ? (
            <p className="text-sm text-slate-500">
              No AI providers saved yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200">
              {providers.map((provider) => (
                <li
                  key={provider.name}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="flex items-center gap-2 font-medium text-slate-900">
                      {provider.name}
                      {provider.active && (
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-200">
                          Active
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Model: {provider.model}
                    </p>
                    <p className="text-sm text-slate-500">
                      Key ending in {provider.hint}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleUse(provider.name)}
                      disabled={busyAction !== null || provider.active}
                      className={primaryButtonStyles}
                    >
                      Use this
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(provider.name)}
                      disabled={busyAction !== null}
                      className={secondaryButtonStyles}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <form
        noValidate
        onSubmit={handleSave}
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Add or update a provider
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Paste an API key, check it, choose a model, then save.
          </p>
        </div>

        <div>
          <label
            htmlFor="provider-name"
            className="block text-sm font-medium text-slate-700"
          >
            Provider
          </label>
          <select
            id="provider-name"
            name="ai-provider"
            value={providerName}
            onChange={(event) => handleProviderChange(event.target.value)}
            autoComplete="off"
            className={fieldStyles}
          >
            {AI_PROVIDER_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="provider-address"
            className="block text-sm font-medium text-slate-700"
          >
            Address
          </label>
          <input
            id="provider-address"
            name="ai-address"
            type="url"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            readOnly={providerName !== "Other"}
            placeholder="https://example.com/v1"
            autoComplete="off"
            spellCheck={false}
            className={`${fieldStyles} read-only:bg-slate-50 read-only:text-slate-600`}
          />
          {providerName === "Other" && (
            <p className="mt-1.5 text-xs text-slate-500">
              The address must start with https://.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="api-key"
            className="block text-sm font-medium text-slate-700"
          >
            API key
          </label>
          <input
            id="api-key"
            name="ai-api-key"
            type="password"
            value={apiKey}
            onChange={(event) => {
              setApiKey(event.target.value);
              if (checkError) setCheckError("");
              if (saveError) setSaveError("");
            }}
            placeholder="Paste the API key"
            autoComplete="off"
            spellCheck={false}
            className={fieldStyles}
          />
        </div>

        <div>
          <button
            type="button"
            onClick={handleCheckKey}
            disabled={isChecking}
            className={secondaryButtonStyles}
          >
            {isChecking ? "Checking..." : "Check key"}
          </button>

          {checkError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {checkError}
            </p>
          )}

          {checkMessage && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
            >
              {checkMessage}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="model"
            className="block text-sm font-medium text-slate-700"
          >
            Model
          </label>
          <select
            id="model"
            name="ai-model"
            value={model}
            onChange={(event) => setModel(event.target.value)}
            disabled={models.length === 0}
            autoComplete="off"
            className={fieldStyles}
          >
            <option value="">
              {models.length === 0
                ? "Check key to load models"
                : "Choose a model"}
            </option>
            {models.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {saveError && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {saveError}
          </p>
        )}

        {saveMessage && (
          <p
            role="status"
            className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
          >
            {saveMessage}
          </p>
        )}

        <div className="pt-1">
          <button
            type="submit"
            disabled={isSaving}
            className={primaryButtonStyles}
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </main>
  );
}
