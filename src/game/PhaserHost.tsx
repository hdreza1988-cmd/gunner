import Phaser from 'phaser';
import { useEffect, useRef } from 'react';
import { GameBridge, PhaserGameScene } from './PhaserGameScene';

interface PhaserHostProps {
  bridge: GameBridge;
  onSceneReady: (scene: PhaserGameScene) => void;
}

export function PhaserHost({ bridge, onSceneReady }: PhaserHostProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef(bridge);
  bridgeRef.current = bridge;

  useEffect(() => {
    if (!containerRef.current) return;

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

    const readyCheck = window.setInterval(() => {
      if (playScene.scene && playScene.sys?.isActive()) {
        window.clearInterval(readyCheck);
        onSceneReady(playScene);
      }
    }, 50);

    return () => {
      window.clearInterval(readyCheck);
      game.destroy(true);
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full overflow-hidden" />;
}
