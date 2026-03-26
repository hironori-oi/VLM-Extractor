"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface MasterCandidate {
  value: string;
  similarity: number;
}

interface StaticProps {
  /** Pre-fetched candidates to display directly */
  candidates: MasterCandidate[];
  onSelect: (value: string) => void;
}

interface ApiDrivenProps {
  /** The current field value to match against the master dataset */
  fieldValue: string;
  /** The master dataset ID to search in */
  datasetId: string;
  /** The match type (exact, prefix, suffix, partial, fuzzy) */
  matchType: string;
  /** Callback when a candidate is selected */
  onSelect: (value: string) => void;
}

type MasterCandidateSelectorProps = StaticProps | ApiDrivenProps;

function isApiDriven(
  props: MasterCandidateSelectorProps
): props is ApiDrivenProps {
  return "fieldValue" in props;
}

export function MasterCandidateSelector(props: MasterCandidateSelectorProps) {
  const { onSelect } = props;

  if (isApiDriven(props)) {
    return <ApiDrivenSelector {...props} />;
  }

  return <StaticSelector candidates={props.candidates} onSelect={onSelect} />;
}

function StaticSelector({
  candidates,
  onSelect,
}: {
  candidates: MasterCandidate[];
  onSelect: (value: string) => void;
}) {
  if (candidates.length === 0) return null;

  return (
    <Select onValueChange={onSelect}>
      <SelectTrigger className="h-7 text-xs w-[200px]">
        <SelectValue placeholder="類似候補を選択" />
      </SelectTrigger>
      <SelectContent>
        {candidates.map((c) => (
          <SelectItem key={c.value} value={c.value}>
            <span className="flex items-center justify-between gap-2">
              <span>{c.value}</span>
              <span className="text-xs text-muted-foreground">
                {Math.round(c.similarity * 100)}%
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ApiDrivenSelector({
  fieldValue,
  datasetId,
  matchType,
  onSelect,
}: ApiDrivenProps) {
  const [candidates, setCandidates] = useState<MasterCandidate[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!fieldValue || !datasetId) {
      setCandidates([]);
      return;
    }

    const controller = new AbortController();

    async function fetchCandidates() {
      setIsLoading(true);
      try {
        const res = await fetch("/api/masters/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            value: fieldValue,
            dataset_id: datasetId,
            match_type: matchType,
            limit: 5,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          setCandidates([]);
          return;
        }

        const json = await res.json();
        const data = json.data;

        const mapped: MasterCandidate[] = [];

        if (data.exact_match) {
          mapped.push({ value: data.exact_match.value, similarity: 1.0 });
        }

        if (data.candidates && Array.isArray(data.candidates)) {
          for (const c of data.candidates) {
            mapped.push({
              value: c.value,
              similarity: c.similarity ?? 0.5,
            });
          }
        }

        setCandidates(mapped);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setCandidates([]);
      } finally {
        setIsLoading(false);
      }
    }

    const timer = setTimeout(fetchCandidates, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fieldValue, datasetId, matchType]);

  if (isLoading) {
    return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
  }

  if (candidates.length === 0) return null;

  return (
    <StaticSelector candidates={candidates} onSelect={onSelect} />
  );
}
