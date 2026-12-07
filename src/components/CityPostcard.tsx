import React, { useEffect, useRef } from 'react';
import { drawTileArtwork, getLoadedArtBundle, loadArtBundle } from '../scene/artworkLoader';
import { drawCityIllustration } from '../scene/cityIllustrations';

interface CityPostcardProps {
  tileId: number;
  className?: string;
}

export const CityPostcard: React.FC<CityPostcardProps> = ({ tileId, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;

    const render = () => {
      if (cancelled) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bundle = getLoadedArtBundle();
      const drew = bundle
        ? drawTileArtwork(ctx, bundle, tileId, 2, 2, canvas.width - 4, canvas.height - 4, 8)
        : false;
      if (!drew) {
        drawCityIllustration(ctx, tileId, canvas.width / 2, canvas.height / 2, 1.82);
      }
    };

    render();
    if (!getLoadedArtBundle()) {
      loadArtBundle().then(() => render());
    }

    return () => {
      cancelled = true;
    };
  }, [tileId]);

  return (
    <canvas
      ref={canvasRef}
      width={460}
      height={264}
      className={`w-full h-auto rounded-lg block ${className}`}
    />
  );
};
