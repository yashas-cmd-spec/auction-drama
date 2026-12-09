import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { TeamSquadEntry } from '../types';

export type BallroomCameraMode = 'AUTO' | 'STAGE' | 'TABLE' | 'PODIUM';

interface Wcc3AuctionBallroom3DProps {
  teamSquads: TeamSquadEntry[];
  highestBidderTeamId: string | null;
  currentPlayerId: string | null;
  lastBidSeq: number;
  secondsLeft: number;
  isLive: boolean;
  lotResultStatus: 'SOLD' | 'UNSOLD' | null;
  cameraMode: BallroomCameraMode;
}

interface TableRig {
  teamId: string;
  position: THREE.Vector3;
  paddleGroup: THREE.Group;
  spotlight: THREE.SpotLight;
  glowRing: THREE.Mesh;
  liftProgress: number;
}

// 10 round table positions arranged on the ballroom floor (5 left wing, 5 right wing)
const TABLE_COORDS: Array<{ x: number; z: number; rotY: number }> = [
  { x: -8.6, z: -2.2, rotY: 0.35 },
  { x: -4.2, z: -2.8, rotY: 0.18 },
  { x: -10.2, z: 2.6, rotY: 0.45 },
  { x: -5.4, z: 3.1, rotY: 0.22 },
  { x: -1.8, z: 5.0, rotY: 0.08 },
  { x: 4.2, z: -2.8, rotY: -0.18 },
  { x: 8.6, z: -2.2, rotY: -0.35 },
  { x: 5.4, z: 3.1, rotY: -0.22 },
  { x: 10.2, z: 2.6, rotY: -0.45 },
  { x: 1.8, z: 5.0, rotY: -0.08 },
];

function createQuiltedWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, '#3a0d5c');
    grad.addColorStop(0.5, '#260840');
    grad.addColorStop(1, '#310a50');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    const step = 64;
    for (let y = 0; y <= 256; y += step) {
      for (let x = 0; x <= 256; x += step) {
        // Diamond puff shading
        const rg = ctx.createRadialGradient(x + step / 2, y + step / 2, 4, x + step / 2, y + step / 2, step * 0.65);
        rg.addColorStop(0, 'rgba(147, 51, 234, 0.32)');
        rg.addColorStop(0.7, 'rgba(59, 7, 100, 0.15)');
        rg.addColorStop(1, 'rgba(10, 2, 24, 0.65)');
        ctx.fillStyle = rg;
        ctx.fillRect(x, y, step, step);

        // Diamond seams
        ctx.strokeStyle = 'rgba(12, 3, 28, 0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + step / 2, y);
        ctx.lineTo(x + step, y + step / 2);
        ctx.lineTo(x + step / 2, y + step);
        ctx.lineTo(x, y + step / 2);
        ctx.closePath();
        ctx.stroke();

        // Tuft button
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(x + step / 2, y, 2.5, 0, Math.PI * 2);
        ctx.arc(x, y + step / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarpetFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d0420';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStageBannerTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0, '#1e0b45');
    g.addColorStop(0.5, '#3b0a64');
    g.addColorStop(1, '#12082e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // Diagonal WCC3 energy streaks
    ctx.fillStyle = 'rgba(236, 72, 153, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 200);
    ctx.lineTo(512, 30);
    ctx.lineTo(512, 95);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(420, 0);
    ctx.lineTo(512, 0);
    ctx.lineTo(0, 115);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 240);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YCS PRESENTS', 256, 78);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px sans-serif';
    ctx.fillText(label, 256, 148);

    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('LIVE FRANCHISE AUCTION ARENA', 256, 198);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Wcc3AuctionBallroom3D: React.FC<Wcc3AuctionBallroom3DProps> = ({
  teamSquads,
  highestBidderTeamId,
  currentPlayerId,
  lastBidSeq,
  secondsLeft,
  isLive,
  lotResultStatus,
  cameraMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Refs synced from React props into the Three.js animation loop
  const stateRef = useRef({
    highestBidderTeamId,
    lastBidSeq,
    secondsLeft,
    isLive,
    lotResultStatus,
    cameraMode,
    bidFocusUntil: 0,
    hammerPulseUntil: 0,
  });

  useEffect(() => {
    stateRef.current.highestBidderTeamId = highestBidderTeamId;
    stateRef.current.secondsLeft = secondsLeft;
    stateRef.current.isLive = isLive;
    stateRef.current.lotResultStatus = lotResultStatus;
    stateRef.current.cameraMode = cameraMode;
  }, [highestBidderTeamId, secondsLeft, isLive, lotResultStatus, cameraMode]);

  useEffect(() => {
    if (lastBidSeq > 0) {
      stateRef.current.lastBidSeq = lastBidSeq;
      stateRef.current.bidFocusUntil = performance.now() + 2800;
      stateRef.current.hammerPulseUntil = performance.now() + 500;
    }
  }, [lastBidSeq]);

  useEffect(() => {
    stateRef.current.bidFocusUntil = 0; // Snap back to wide stage on new player reveal
  }, [currentPlayerId]);

  useEffect(() => {
    if (lotResultStatus) {
      stateRef.current.hammerPulseUntil = performance.now() + 1400;
    }
  }, [lotResultStatus]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#130428');
    scene.fog = new THREE.FogExp2('#16052e', 0.022);

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.1,
      100
    );
    camera.position.set(0, 5.4, 13.8);

    // Lighting — WCC3 Warm Gold Stage + Purple/Magenta Ambient
    const ambient = new THREE.AmbientLight('#d8b4fe', 1.35);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#f9a8d4', '#2e1065', 1.15);
    scene.add(hemi);

    const stageKeyLight = new THREE.SpotLight('#fef08a', 145, 50, Math.PI / 3.6, 0.45, 1.2);
    stageKeyLight.position.set(0, 12, -2);
    stageKeyLight.target.position.set(0, 1.5, -10);
    scene.add(stageKeyLight);
    scene.add(stageKeyLight.target);

    const floorFillLight = new THREE.PointLight('#fde68a', 32, 32);
    floorFillLight.position.set(0, 7.5, 2.5);
    scene.add(floorFillLight);

    const magentaWashL = new THREE.PointLight('#ec4899', 36, 30);
    magentaWashL.position.set(-9, 6, -7);
    scene.add(magentaWashL);

    const blueWashR = new THREE.PointLight('#38bdf8', 32, 30);
    blueWashR.position.set(9, 6, -7);
    scene.add(blueWashR);

    const textureLoader = new THREE.TextureLoader();
    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Ballroom Floor
    const floorTex = createCarpetFloorTexture();
    disposables.push(floorTex);
    const floorGeo = new THREE.PlaneGeometry(54, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.75,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    disposables.push(floorGeo, floorMat);

    // 2. Quilted Plum-Purple Ballroom Walls
    const wallTex = createQuiltedWallTexture();
    disposables.push(wallTex);
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.65,
      metalness: 0.1,
    });
    disposables.push(wallMat);

    const backWallGeo = new THREE.PlaneGeometry(46, 15);
    const backWall = new THREE.Mesh(backWallGeo, wallMat);
    backWall.position.set(0, 7.2, -16.5);
    scene.add(backWall);

    const leftWall = new THREE.Mesh(backWallGeo, wallMat);
    leftWall.position.set(-19, 7.2, -1);
    leftWall.rotation.y = Math.PI / 2;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(backWallGeo, wallMat);
    rightWall.position.set(19, 7.2, -1);
    rightWall.rotation.y = -Math.PI / 2;
    scene.add(rightWall);
    disposables.push(backWallGeo);

    // 3. Elevated WCC3 Main Stage & Magenta Neon Steps
    const stageDeckGeo = new THREE.BoxGeometry(22, 0.7, 7.2);
    const stageDeckMat = new THREE.MeshStandardMaterial({
      color: '#250b47',
      roughness: 0.35,
      metalness: 0.45,
    });
    const stageDeck = new THREE.Mesh(stageDeckGeo, stageDeckMat);
    stageDeck.position.set(0, 0.35, -11.5);
    scene.add(stageDeck);

    const stepGeo = new THREE.BoxGeometry(23.2, 0.28, 8.2);
    const stepMat = new THREE.MeshStandardMaterial({
      color: '#1b0736',
      roughness: 0.4,
      metalness: 0.4,
    });
    const stageStep = new THREE.Mesh(stepGeo, stepMat);
    stageStep.position.set(0, 0.14, -11.3);
    scene.add(stageStep);

    const neonTrimMat = new THREE.MeshStandardMaterial({
      color: '#f472b6',
      emissive: '#ec4899',
      emissiveIntensity: 1.6,
    });
    const trimGeo = new THREE.BoxGeometry(22.1, 0.08, 0.12);
    const stageTrim = new THREE.Mesh(trimGeo, neonTrimMat);
    stageTrim.position.set(0, 0.7, -7.88);
    scene.add(stageTrim);

    const cyanTrimMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.4,
    });
    disposables.push(stageDeckGeo, stageDeckMat, stepGeo, stepMat, neonTrimMat, trimGeo, cyanTrimMat);

    // Center Stage Backdrop Banner & Angled Wing Fins (from reference image 2)
    const bannerTex = createStageBannerTexture('AUCTION DRAMA');
    const bannerGeo = new THREE.PlaneGeometry(6.8, 3.8);
    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissive: '#4c1d95',
      emissiveMap: bannerTex,
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
    bannerMesh.position.set(0, 3.6, -14.2);
    scene.add(bannerMesh);
    disposables.push(bannerTex, bannerGeo, bannerMat);

    // Angular Glowing Stage Wing Fins
    const finGeo = new THREE.BoxGeometry(3.6, 5.2, 0.25);
    const finMat = new THREE.MeshStandardMaterial({
      color: '#1e1b4b',
      emissive: '#3b82f6',
      emissiveIntensity: 0.42,
      roughness: 0.35,
    });
    [-6.6, 6.6].forEach((xPos, idx) => {
      const fin = new THREE.Mesh(finGeo, finMat);
      fin.position.set(xPos, 3.3, -13.6);
      fin.rotation.y = idx === 0 ? 0.32 : -0.32;
      scene.add(fin);

      const finEdge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.25, 0.3), neonTrimMat);
      finEdge.position.set(xPos + (idx === 0 ? 1.75 : -1.75), 3.3, -13.1);
      scene.add(finEdge);
    });
    disposables.push(finGeo, finMat);

    // Vertical IPL Team Logo Pillars flanking Stage
    const pillarGeo = new THREE.BoxGeometry(1.15, 6.2, 0.55);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#190833',
      emissive: '#6d28d9',
      emissiveIntensity: 0.32,
      roughness: 0.3,
    });
    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-4.65, 3.8, -13.2);
    scene.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(4.65, 3.8, -13.2);
    scene.add(rightPillar);
    disposables.push(pillarGeo, pillarMat);

    // Populate vertical pillar plaques with actual IPL Team Logos
    const badgeGeo = new THREE.PlaneGeometry(0.88, 0.88);
    teamSquads.slice(0, 10).forEach((ts, idx) => {
      const side = idx < 5 ? -1 : 1;
      const row = idx % 5;
      const tex = textureLoader.load(ts.team.logoUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
      const badge = new THREE.Mesh(badgeGeo, mat);
      badge.position.set(side * 4.65, 1.55 + row * 1.05, -12.91);
      scene.add(badge);
      disposables.push(tex, mat);
    });
    disposables.push(badgeGeo);

    // 4. Center Auctioneer Podium + 3D Auctioneer + Gavel + Golden Trophy
    const podiumGroup = new THREE.Group();
    podiumGroup.position.set(0, 0.7, -9.8);
    scene.add(podiumGroup);

    const podiumBodyGeo = new THREE.BoxGeometry(1.45, 1.15, 0.85);
    const podiumBodyMat = new THREE.MeshStandardMaterial({
      color: '#2e0b4f',
      roughness: 0.3,
      metalness: 0.4,
    });
    const podiumBody = new THREE.Mesh(podiumBodyGeo, podiumBodyMat);
    podiumBody.position.y = 0.57;
    podiumGroup.add(podiumBody);

    const podiumTopGeo = new THREE.BoxGeometry(1.68, 0.1, 1.02);
    const podiumTop = new THREE.Mesh(podiumTopGeo, neonTrimMat);
    podiumTop.position.y = 1.18;
    podiumGroup.add(podiumTop);

    // Auctioneer Figure behind Podium
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d9a47e', roughness: 0.65 });
    const vestMat = new THREE.MeshStandardMaterial({ color: '#9f1239', roughness: 0.5 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.7 });

    const aucTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.68, 12), vestMat);
    aucTorso.position.set(0, 1.48, -0.25);
    podiumGroup.add(aucTorso);

    const aucHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), skinMat);
    aucHead.position.set(0, 1.98, -0.25);
    podiumGroup.add(aucHead);

    const aucHair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    aucHair.position.set(0, 2.02, -0.27);
    podiumGroup.add(aucHair);

    // Animated Gavel Arm
    const gavelArmPivot = new THREE.Group();
    gavelArmPivot.position.set(0.32, 1.62, -0.18);
    podiumGroup.add(gavelArmPivot);

    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.46, 8), shirtMat);
    armMesh.position.set(0, -0.16, 0.16);
    armMesh.rotation.x = -0.85;
    gavelArmPivot.add(armMesh);

    const goldMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#b45309',
      emissiveIntensity: 0.3,
      metalness: 0.85,
      roughness: 0.2,
    });
    const gavelHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), goldMat);
    gavelHandle.position.set(0, -0.28, 0.36);
    gavelHandle.rotation.x = Math.PI / 3;
    gavelArmPivot.add(gavelHandle);

    const gavelHead = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), goldMat);
    gavelHead.position.set(0, -0.18, 0.44);
    gavelHead.rotation.z = Math.PI / 2;
    gavelArmPivot.add(gavelHead);

    // Golden IPL Championship Trophy on Pedestal beside Podium
    const trophyPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.5, 0.95, 16),
      podiumBodyMat
    );
    trophyPedestal.position.set(2.05, 1.18, -10.3);
    scene.add(trophyPedestal);

    const trophyCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.14, 0.65, 16),
      goldMat
    );
    trophyCup.position.set(2.05, 2.05, -10.3);
    scene.add(trophyCup);

    const trophyBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.22, 14),
      goldMat
    );
    trophyBase.position.set(2.05, 1.72, -10.3);
    scene.add(trophyBase);

    // Left & Right Stage Wing Announcer Desks
    [-7.8, 7.8].forEach((xDesk) => {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 1.1), podiumBodyMat);
      desk.position.set(xDesk, 1.18, -9.7);
      scene.add(desk);

      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.08, 1.2), neonTrimMat);
      deskTop.position.set(xDesk, 1.66, -9.7);
      scene.add(deskTop);

      [-1.3, 0, 1.3].forEach((off) => {
        const rep = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.65, 10), hairMat);
        rep.position.set(xDesk + off, 1.8, -10.45);
        scene.add(rep);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
        head.position.set(xDesk + off, 2.25, -10.45);
        scene.add(head);
      });
    });

    disposables.push(
      podiumBodyGeo,
      podiumBodyMat,
      podiumTopGeo,
      skinMat,
      vestMat,
      shirtMat,
      hairMat,
      goldMat
    );

    // 5. 10 3D Round Franchise Bidding Tables on the Ballroom Floor
    const tableRigs: TableRig[] = [];
    const tableTopGeo = new THREE.CylinderGeometry(1.55, 1.62, 0.85, 24);
    const laptopGeo = new THREE.BoxGeometry(0.42, 0.03, 0.3);
    const laptopScreenGeo = new THREE.BoxGeometry(0.42, 0.28, 0.02);
    const screenGlowMat = new THREE.MeshBasicMaterial({ color: '#60a5fa' });
    const laptopMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.3 });
    const chairGeo = new THREE.BoxGeometry(0.55, 0.95, 0.52);
    const tentGeo = new THREE.BoxGeometry(0.68, 0.42, 0.24);
    const tentLogoGeo = new THREE.PlaneGeometry(0.58, 0.36);
    const paddleDiscGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 18);
    const paddleStickGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8);
    const ringGeo = new THREE.RingGeometry(1.7, 2.05, 32);

    disposables.push(
      tableTopGeo,
      laptopGeo,
      laptopScreenGeo,
      screenGlowMat,
      laptopMat,
      chairGeo,
      tentGeo,
      tentLogoGeo,
      paddleDiscGeo,
      paddleStickGeo,
      ringGeo
    );

    teamSquads.slice(0, 10).forEach((ts, idx) => {
      const coord = TABLE_COORDS[idx % TABLE_COORDS.length];
      const teamColor = ts.team.primaryColor || '#eab308';
      const secColor = ts.team.secondaryColor || '#1e1b4b';

      const group = new THREE.Group();
      group.position.set(coord.x, 0, coord.z);
      group.rotation.y = coord.rotY;
      scene.add(group);

      // Draped Tablecloth
      const clothMat = new THREE.MeshStandardMaterial({
        color: teamColor,
        roughness: 0.72,
        metalness: 0.08,
      });
      const table = new THREE.Mesh(tableTopGeo, clothMat);
      table.position.y = 0.43;
      group.add(table);

      // Active Floor Glow Ring under table
      const ringMat = new THREE.MeshBasicMaterial({
        color: teamColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.15,
      });
      const glowRing = new THREE.Mesh(ringGeo, ringMat);
      glowRing.rotation.x = -Math.PI / 2;
      glowRing.position.y = 0.02;
      group.add(glowRing);

      // Laptops on Table
      [-0.52, 0.52].forEach((lx) => {
        const lBase = new THREE.Mesh(laptopGeo, laptopMat);
        lBase.position.set(lx, 0.87, 0.25);
        group.add(lBase);
        const lScr = new THREE.Mesh(laptopScreenGeo, screenGlowMat);
        lScr.position.set(lx, 1.0, 0.1);
        lScr.rotation.x = -0.25;
        group.add(lScr);
      });

      // Team Logo Tent Card on Table
      const tentMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
      const tent = new THREE.Mesh(tentGeo, tentMat);
      tent.position.set(0, 1.04, -0.55);
      group.add(tent);

      const logoTex = textureLoader.load(ts.team.logoUrl);
      logoTex.colorSpace = THREE.SRGBColorSpace;
      const logoMat = new THREE.MeshBasicMaterial({ map: logoTex, transparent: true });
      const logoFront = new THREE.Mesh(tentLogoGeo, logoMat);
      logoFront.position.set(0, 1.05, -0.42);
      group.add(logoFront);
      const logoBack = new THREE.Mesh(tentLogoGeo, logoMat);
      logoBack.position.set(0, 1.05, -0.68);
      logoBack.rotation.y = Math.PI;
      group.add(logoBack);

      // 4 Seated Franchise Representatives + Chairs
      const repShirtMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? teamColor : secColor,
        roughness: 0.65,
      });
      const chairMat = new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? '#7f1d1d' : '#78350f',
        roughness: 0.7,
      });

      const seatAngles = [0.65, 2.2, 3.9, 5.5];
      let bidderPaddleGroup = new THREE.Group();

      seatAngles.forEach((ang, sIdx) => {
        const sx = Math.cos(ang) * 1.9;
        const sz = Math.sin(ang) * 1.9;

        const chair = new THREE.Mesh(chairGeo, chairMat);
        chair.position.set(sx * 1.08, 0.48, sz * 1.08);
        chair.lookAt(0, 0.48, 0);
        group.add(chair);

        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.55, 10), repShirtMat);
        torso.position.set(sx, 0.92, sz);
        group.add(torso);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), skinMat);
        head.position.set(sx, 1.32, sz);
        group.add(head);

        // Attach Animated Bid Paddle to Seat 0 (facing stage)
        if (sIdx === 0) {
          bidderPaddleGroup = new THREE.Group();
          bidderPaddleGroup.position.set(sx, 1.15, sz);
          group.add(bidderPaddleGroup);

          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.45, 8), repShirtMat);
          arm.position.set(0, 0.2, 0);
          bidderPaddleGroup.add(arm);

          const stick = new THREE.Mesh(paddleStickGeo, goldMat);
          stick.position.set(0, 0.52, 0);
          bidderPaddleGroup.add(stick);

          const paddleMat = new THREE.MeshStandardMaterial({
            color: teamColor,
            emissive: '#facc15',
            emissiveIntensity: 0.9,
          });
          const disc = new THREE.Mesh(paddleDiscGeo, paddleMat);
          disc.rotation.x = Math.PI / 2;
          disc.position.set(0, 0.78, 0);
          bidderPaddleGroup.add(disc);
          disposables.push(paddleMat);
        }
      });

      // Overhead Table Spotlight (flares when team bids!)
      const tableSpot = new THREE.SpotLight(teamColor, 0, 14, Math.PI / 5, 0.5, 1.2);
      tableSpot.position.set(coord.x, 7.5, coord.z + 1.5);
      tableSpot.target.position.set(coord.x, 0.6, coord.z);
      scene.add(tableSpot);
      scene.add(tableSpot.target);

      tableRigs.push({
        teamId: ts.teamId,
        position: new THREE.Vector3(coord.x, 0, coord.z),
        paddleGroup: bidderPaddleGroup,
        spotlight: tableSpot,
        glowRing,
        liftProgress: 0,
      });

      disposables.push(clothMat, ringMat, tentMat, logoTex, logoMat, repShirtMat, chairMat);
    });

    // Camera targets for smooth damping
    const currentCamPos = new THREE.Vector3(0, 5.4, 13.8);
    const currentLookAt = new THREE.Vector3(0, 2.2, -9.5);
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    let animFrame = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animFrame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const nowMs = performance.now();
      const st = stateRef.current;

      // Determine Camera Shot
      const activeTable = st.highestBidderTeamId
        ? tableRigs.find((t) => t.teamId === st.highestBidderTeamId) || null
        : null;

      let effectiveShot: BallroomCameraMode = st.cameraMode;
      if (effectiveShot === 'AUTO') {
        if (st.lotResultStatus) {
          effectiveShot = 'PODIUM';
        } else if (activeTable && nowMs < st.bidFocusUntil) {
          effectiveShot = 'TABLE';
        } else if (st.isLive && st.secondsLeft > 0 && st.secondsLeft <= 4) {
          effectiveShot = 'PODIUM';
        } else {
          effectiveShot = 'STAGE';
        }
      }

      if (effectiveShot === 'TABLE' && activeTable) {
        const sideSign = activeTable.position.x >= 0 ? -1 : 1;
        desiredCamPos.set(
          activeTable.position.x + sideSign * 3.1,
          2.65,
          activeTable.position.z + 4.1
        );
        desiredLookAt.set(activeTable.position.x, 1.35, activeTable.position.z - 0.3);
      } else if (effectiveShot === 'PODIUM') {
        desiredCamPos.set(
          2.6 + Math.sin(elapsed * 0.45) * 0.35,
          2.85,
          -3.9
        );
        desiredLookAt.set(0.35, 2.15, -10.2);
      } else {
        // STAGE wide sweeping ballroom view
        desiredCamPos.set(
          Math.sin(elapsed * 0.22) * 1.4,
          5.3 + Math.cos(elapsed * 0.3) * 0.18,
          13.6
        );
        desiredLookAt.set(0, 2.25, -9.5);
      }

      const damp = 1 - Math.exp(-3.4 * dt);
      currentCamPos.lerp(desiredCamPos, damp);
      currentLookAt.lerp(desiredLookAt, damp);
      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookAt);

      // Animate Auctioneer Gavel Slam
      if (nowMs < st.hammerPulseUntil) {
        gavelArmPivot.rotation.x = Math.sin((st.hammerPulseUntil - nowMs) * 0.025) * 0.7;
      } else {
        gavelArmPivot.rotation.x = THREE.MathUtils.lerp(gavelArmPivot.rotation.x, 0, damp * 2);
      }

      // Animate Golden Trophy slow rotation
      trophyCup.rotation.y = elapsed * 0.5;

      // Animate 10 Round Table Bid Paddles & Spotlights
      tableRigs.forEach((rig) => {
        const isBidding = rig.teamId === st.highestBidderTeamId;
        rig.liftProgress = THREE.MathUtils.lerp(rig.liftProgress, isBidding ? 1 : 0, dt * 6);
        rig.paddleGroup.position.y = 0.85 + rig.liftProgress * 0.85;
        rig.paddleGroup.rotation.z = Math.sin(elapsed * 5) * 0.08 * rig.liftProgress;
        rig.spotlight.intensity = THREE.MathUtils.lerp(
          rig.spotlight.intensity,
          isBidding ? 55 : 0,
          dt * 5
        );
        const ringMat = rig.glowRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = isBidding ? 0.55 + Math.sin(elapsed * 6) * 0.2 : 0.14;
      });

      renderer.render(scene, camera);
    };

    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animFrame);
      resizeObserver.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [teamSquads]);

  if (webglFailed) {
    return (
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(236,72,153,0.3), rgba(46,11,79,0.92) 55%, #0f0421 100%)',
        }}
      />
    );
  }

  return <div ref={containerRef} className="absolute inset-0 w-full h-full" />;
};
