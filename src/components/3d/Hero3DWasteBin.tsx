'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function Hero3DWasteBin() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    if (!containerRef.current) return;

    // Check WebGL availability
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setWebglSupported(false);
        return;
      }
    } catch {
      setWebglSupported(false);
      return;
    }

    const container = containerRef.current;
    const width = container.clientWidth || 520;
    const height = container.clientHeight || 520;

    // Scene
    const scene = new THREE.Scene();

    // Camera
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.8, 7.2);
    camera.lookAt(0, 0.2, 0);

    // Renderer
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);
    } catch {
      setWebglSupported(false);
      return;
    }

    // Lights
    const ambientLight = new THREE.AmbientLight(0xe5f1e7, 1.4);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 2.2);
    mainLight.position.set(5, 8, 6);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 1024;
    mainLight.shadow.mapSize.height = 1024;
    mainLight.shadow.camera.near = 0.5;
    mainLight.shadow.camera.far = 25;
    mainLight.shadow.bias = -0.001;
    scene.add(mainLight);

    const rimLight = new THREE.DirectionalLight(0x8fc49a, 1.5);
    rimLight.position.set(-6, -2, -4);
    scene.add(rimLight);

    // Main Group for interactive mouse parallax
    const mainGroup = new THREE.Group();
    scene.add(mainGroup);

    // MATERIALS
    const forestGreenMat = new THREE.MeshStandardMaterial({
      color: 0x173d2b,
      roughness: 0.35,
      metalness: 0.15,
    });

    const primaryGreenMat = new THREE.MeshStandardMaterial({
      color: 0x2f6b4f,
      roughness: 0.3,
      metalness: 0.2,
    });

    const sageGreenMat = new THREE.MeshStandardMaterial({
      color: 0x8fc49a,
      roughness: 0.4,
      metalness: 0.1,
    });

    const mintMat = new THREE.MeshStandardMaterial({
      color: 0xe5f1e7,
      roughness: 0.5,
      metalness: 0.05,
    });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x102c20,
      roughness: 0.6,
      metalness: 0.3,
    });

    const glassHousingMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.85,
      opacity: 0.95,
      transparent: true,
      roughness: 0.1,
      ior: 1.45,
    });

    const sensorGlowMat = new THREE.MeshStandardMaterial({
      color: 0x8fc49a,
      emissive: 0x2f6b4f,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });

    // 1. DUAL SMART BINS ASSEMBLY
    // Bin 1: Organic Bin (Left)
    const bin1Group = new THREE.Group();
    bin1Group.position.set(-0.7, -0.4, 0);

    const bodyGeo1 = new THREE.CylinderGeometry(0.55, 0.48, 1.6, 32);
    const bodyMesh1 = new THREE.Mesh(bodyGeo1, primaryGreenMat);
    bodyMesh1.castShadow = true;
    bodyMesh1.receiveShadow = true;
    bin1Group.add(bodyMesh1);

    const baseRingGeo = new THREE.CylinderGeometry(0.5, 0.52, 0.1, 32);
    const baseMesh1 = new THREE.Mesh(baseRingGeo, darkTrimMat);
    baseMesh1.position.y = -0.8;
    bin1Group.add(baseMesh1);

    // Lid 1 (Slightly tilted open)
    const lidGeo1 = new THREE.CylinderGeometry(0.6, 0.58, 0.15, 32);
    const lidMesh1 = new THREE.Mesh(lidGeo1, sageGreenMat);
    lidMesh1.position.set(0, 0.85, 0);
    lidMesh1.rotation.z = -0.12;
    bin1Group.add(lidMesh1);

    // Ultrasonic Sensor Pill on Lid 1
    const sensorGeo1 = new THREE.CapsuleGeometry(0.08, 0.25, 8, 16);
    const sensorMesh1 = new THREE.Mesh(sensorGeo1, glassHousingMat);
    sensorMesh1.rotation.z = Math.PI / 2;
    sensorMesh1.position.set(0, 0.96, 0.15);
    bin1Group.add(sensorMesh1);

    mainGroup.add(bin1Group);

    // Bin 2: Recyclable Bin (Right, slightly foreground)
    const bin2Group = new THREE.Group();
    bin2Group.position.set(0.7, -0.2, 0.3);

    const bodyGeo2 = new THREE.CylinderGeometry(0.58, 0.5, 1.8, 32);
    const bodyMesh2 = new THREE.Mesh(bodyGeo2, forestGreenMat);
    bodyMesh2.castShadow = true;
    bodyMesh2.receiveShadow = true;
    bin2Group.add(bodyMesh2);

    const baseMesh2 = new THREE.Mesh(baseRingGeo, darkTrimMat);
    baseMesh2.position.y = -0.9;
    bin2Group.add(baseMesh2);

    // Lid 2 (Level lid with sensor module)
    const lidGeo2 = new THREE.CylinderGeometry(0.62, 0.6, 0.16, 32);
    const lidMesh2 = new THREE.Mesh(lidGeo2, sageGreenMat);
    lidMesh2.position.set(0, 0.96, 0);
    bin2Group.add(lidMesh2);

    // Dual Ultrasonic Eyes (HC-SR04 representation)
    const eyeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16);
    const eye1 = new THREE.Mesh(eyeGeo, sensorGlowMat);
    eye1.rotation.x = Math.PI / 2;
    eye1.position.set(-0.1, 1.05, 0.25);
    bin2Group.add(eye1);

    const eye2 = new THREE.Mesh(eyeGeo, sensorGlowMat);
    eye2.rotation.x = Math.PI / 2;
    eye2.position.set(0.1, 1.05, 0.25);
    bin2Group.add(eye2);

    mainGroup.add(bin2Group);

    // 2. CONTACT SHADOW DISK ON GROUND
    const shadowGeo = new THREE.CircleGeometry(1.9, 32);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x102c20,
      transparent: true,
      opacity: 0.12,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -1.35;
    scene.add(shadowMesh);

    // 3. FLOATING ORGANIC LEAVES & PARTICLES
    const leavesGroup = new THREE.Group();
    mainGroup.add(leavesGroup);

    // Leaf shape creation
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.18, 0.25, 0, 0.5);
    leafShape.quadraticCurveTo(-0.18, 0.25, 0, 0);

    const leafExtrudeSettings = {
      depth: 0.02,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.01,
      bevelThickness: 0.01,
    };
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, leafExtrudeSettings);

    const leaves: { mesh: THREE.Mesh; speed: number; rotSpeed: number; baseY: number; radius: number; angle: number }[] = [];
    const leafCount = 6;

    for (let i = 0; i < leafCount; i++) {
      const isMint = i % 2 === 0;
      const leafMesh = new THREE.Mesh(leafGeo, isMint ? mintMat : sageGreenMat);
      leafMesh.scale.set(0.7, 0.7, 0.7);

      const angle = (i / leafCount) * Math.PI * 2;
      const radius = 1.3 + (i % 3) * 0.25;
      const baseY = -0.5 + (i * 0.35);

      leafMesh.position.set(
        Math.cos(angle) * radius,
        baseY,
        Math.sin(angle) * radius
      );
      leafMesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

      leavesGroup.add(leafMesh);
      leaves.push({
        mesh: leafMesh,
        speed: 0.4 + Math.random() * 0.3,
        rotSpeed: 0.01 + Math.random() * 0.02,
        baseY,
        radius,
        angle,
      });
    }

    // Interactive mouse parallax state
    let targetRotationX = 0;
    let targetRotationY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetRotationY = x * 0.35;
      targetRotationX = y * 0.2;
    };

    window.addEventListener('mousemove', handleMouseMove);

    // Resize handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // Animation Loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsedTime = clock.getElapsedTime();

      // Gentle floating levitation on entire bin assembly
      mainGroup.position.y = Math.sin(elapsedTime * 1.2) * 0.08;

      // Smooth lerp to mouse parallax target
      mainGroup.rotation.y += (targetRotationY - mainGroup.rotation.y) * 0.05;
      mainGroup.rotation.x += (targetRotationX - mainGroup.rotation.x) * 0.05;

      // Animate floating leaves orbiting gently
      leaves.forEach((leaf, idx) => {
        const curAngle = leaf.angle + elapsedTime * leaf.speed * 0.5;
        leaf.mesh.position.x = Math.cos(curAngle) * leaf.radius;
        leaf.mesh.position.z = Math.sin(curAngle) * leaf.radius;
        leaf.mesh.position.y = leaf.baseY + Math.sin(elapsedTime * 2 + idx) * 0.12;
        leaf.mesh.rotation.x += leaf.rotSpeed;
        leaf.mesh.rotation.y += leaf.rotSpeed * 1.2;
      });

      renderer.render(scene, camera);
    };

    animate();

    // Cleanup
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);

      renderer.dispose();
      bodyGeo1.dispose();
      bodyGeo2.dispose();
      lidGeo1.dispose();
      lidGeo2.dispose();
      baseRingGeo.dispose();
      sensorGeo1.dispose();
      eyeGeo.dispose();
      leafGeo.dispose();
      shadowGeo.dispose();

      forestGreenMat.dispose();
      primaryGreenMat.dispose();
      sageGreenMat.dispose();
      mintMat.dispose();
      darkTrimMat.dispose();
      glassHousingMat.dispose();
      sensorGlowMat.dispose();
      shadowMat.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full aspect-square max-w-[500px] mx-auto flex items-center justify-center">
      {/* Soft radial glow behind 3D composition */}
      <div
        className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#8FC49A]/20 via-[#E5F1E7]/40 to-transparent blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {webglSupported ? (
        <div
          ref={containerRef}
          className="w-full h-full cursor-grab active:cursor-grabbing relative z-10"
          aria-label="Interactive 3D model of smart waste segregation bins"
        />
      ) : (
        /* Graceful Non-WebGL Isometric Illustration Fallback */
        <div className="w-full h-full flex flex-col items-center justify-center p-8 relative z-10 text-center">
          <div className="w-48 h-48 rounded-3xl bg-gradient-to-br from-[#173D2B] via-[#2F6B4F] to-[#8FC49A] p-1 shadow-2xl flex items-center justify-center animate-float-gentle">
            <div className="w-full h-full bg-[#102C20]/80 rounded-[22px] flex flex-col items-center justify-center p-6 text-white space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#8FC49A]/20 border border-[#8FC49A]/40 flex items-center justify-center text-[#8FC49A]">
                <svg className="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <span className="text-xs font-semibold tracking-wider uppercase text-[#8FC49A]">Dual SG90 Smart Bins</span>
              <span className="text-[11px] text-[#E5F1E7]/80">IoT Ultrasonic &bull; Active Learning</span>
            </div>
          </div>
        </div>
      )}

      {/* Floating telemetry badge overlay */}
      <div className="absolute bottom-4 left-4 z-20 glass-panel rounded-xl px-3.5 py-2 shadow-sm border border-[#DCE7DE] flex items-center gap-2.5 pointer-events-none">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8FC49A] opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2F6B4F]"></span>
        </span>
        <div className="text-[11px] font-medium text-[#1C2B22]">
          Dual Servo Actuators <span className="text-[#68766D] font-normal">&bull; Real-time AI Vision</span>
        </div>
      </div>
    </div>
  );
}
