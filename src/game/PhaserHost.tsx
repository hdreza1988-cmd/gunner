import Phaser from 'phaser';
import { useEffect, useRef } from 'react';
import { GameBridge, PhaserGameScene } from './PhaserGameScene';

interface PhaserHostProps {
  bridge: GameBridge;
  onSceneReady: (scene: PhaserGameScene | null) => void;
}

export function PhaserHost({ bridge, onSceneReady }: PhaserHostProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef(bridge);
  bridgeRef.current = bridge;
  const onSceneReadyRef = useRef(onSceneReady);
  onSceneReadyRef.current = onSceneReady;

  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;

    const playScene = new PhaserGameScene();
    playScene.configure({
      getSaveData: () => bridgeRef.current.getSaveData(),
      onHudUpdate: (hud) => bridgeRef.current.onHudUpdate(hud),
      onCheckpointChoices: () => bridgeRef.current.onCheckpointChoices(),
      onStageFinished: (res) => bridgeRef.current.onStageFinished(res),
      onCollectLoot: (payload) => bridgeRef.current.onCollectLoot(payload),
      onToast: (msg, tone) => bridgeRef.current.onToast(msg, tone),
    });

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: containerRef.current.clientWidth || window.innerWidth,
      height: containerRef.current.clientHeight || window.innerHeight,
      backgroundColor: '#0B0E11',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      render: {
        antialias: true,
        pixelArt: false,
      },
      scene: [playScene],
    });

    const syncCanvasSize = () => {
      if (disposed || !game.canvas || !game.scale) return;
      const el = containerRef.current;
      if (!el) return;
      const w = Math.max(320, Math.round(el.clientWidth || window.visualViewport?.width || window.innerWidth));
      const h = Math.max(240, Math.round(el.clientHeight || window.visualViewport?.height || window.innerHeight));
      game.scale.resize(w, h);
      game.scale.refresh();
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncCanvasSize) : null;
    ro?.observe(containerRef.current);
    window.addEventListener('resize', syncCanvasSize);
    window.addEventListener('orientationchange', syncCanvasSize);
    window.visualViewport?.addEventListener('resize', syncCanvasSize);

    const readyCheck = window.setInterval(() => {
      if (!disposed && playScene.isSceneActive()) {
        window.clearInterval(readyCheck);
        syncCanvasSize();
        onSceneReadyRef.current(playScene);
      }
    }, 50);

    return () => {
      disposed = true;
      window.clearInterval(readyCheck);
      ro?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('orientationchange', syncCanvasSize);
      window.visualViewport?.removeEventListener('resize', syncCanvasSize);
      onSceneReadyRef.current(null);
      game.destroy(true);
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full overflow-hidden" />;
}
