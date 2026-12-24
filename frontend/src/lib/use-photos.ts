"use client";

import { useState } from "react";
import { useT } from "#i18n";
import { MAX_PHOTOS } from "./requests";
import { uploadImage } from "./upload-image";

/** Photos being attached: each is uploaded right away to `endpoint`, and only its URL is sent later */
export function usePhotos(endpoint: string, initial: string[] = []) {
  const t = useT();
  const [photos, setPhotos] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const add = async (files: FileList) => {
    setError("");
    setUploading(true);
    for (const file of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
      const { url, error: problem } = await uploadImage(endpoint, file);
      if (problem !== undefined) {
        setError(t(problem));
        break;
      }
      setPhotos((list) => [...list, url]);
    }
    setUploading(false);
  };

  return { photos, uploading, error, add, remove: (url: string) => setPhotos((list) => list.filter((p) => p !== url)), clear: () => setPhotos([]) };
}
