import { useEffect, useState } from "react";
import { getBlob } from "../lib/db";

interface Props {
  blobKey: string;
  alt: string;
  className?: string;
}

export default function Thumbnail({ blobKey, alt, className }: Props) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let url: string | undefined;
    // Thumbnail blob is stored at `<id>_thumb` where id is the blobKey without suffix
    const thumbKey = blobKey.replace(/_original$/, "_thumb");
    getBlob(thumbKey).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob);
        setSrc(url);
      }
    });
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [blobKey]);

  if (!src) {
    return (
      <div className={`bg-gray-200 animate-pulse ${className ?? "w-16 h-16"}`} />
    );
  }

  return <img src={src} alt={alt} className={className} />;
}
