"use client";

import { useState } from "react";
import { MAX_PHOTOS } from "./requests";

/** Photos being attached: each is uploaded right away to `endpoint`, and only its URL is sent later */
export function usePhotos(endpoint: string, initial: string[] = []) {
  const [photos, setPhotos] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const add = async (files: FileList) => {
    setError("");
    setUploading(true);
    for (const file of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(endpoint, { method: "POST", body }).catch(() => null);
      const data = await res?.json().catch(() => null);
      if (!res?.ok) {
        setError(data?.error ?? "Slika nije sačuvana.");
        break;
      }
      setPhotos((list) => [...list, data.image]);
    }
    setUploading(false);
  };

  return { photos, uploading, error, add, remove: (url: string) => setPhotos((list) => list.filter((p) => p !== url)), clear: () => setPhotos([]) };
}
