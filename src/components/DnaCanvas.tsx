import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function DnaCanvas() {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!containerRef.current) return;
        const container = containerRef.current;

        let width = window.innerWidth;
        let height = window.innerHeight;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        camera.position.z = 15;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(width, height);
        renderer.setPixelRatio(window.devicePixelRatio);
        container.appendChild(renderer.domElement);

        const dnaGroup = new THREE.Group();

        const segments = 40;
        const radius = 2;
        const heightStep = 0.5;
        const twist = 0.4;

        const ballGeometry = new THREE.SphereGeometry(0.2, 16, 16);
        const stickGeometry = new THREE.CylinderGeometry(0.05, 0.05, radius * 2, 8);

        // Colors updated slightly to match the app's cyberpunk theme 
        // using 0x00ff9d (neon green) and 0x00e5ff (neon cyan) instead of user's colors if we want,
        // but user specifically requested: 0x00d4ff and 0xff00ff. I will keep what user requested.
        const mat1 = new THREE.MeshPhongMaterial({ color: 0x00d4ff, emissive: 0x004466 });
        const mat2 = new THREE.MeshPhongMaterial({ color: 0xff00ff, emissive: 0x660044 });
        const stickMat = new THREE.MeshPhongMaterial({ color: 0xaaaaaa, transparent: true, opacity: 0.6 });

        for (let i = 0; i < segments; i++) {
            const angle = i * twist;
            const y = (i - segments / 2) * heightStep;

            const sphere1 = new THREE.Mesh(ballGeometry, mat1);
            sphere1.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
            dnaGroup.add(sphere1);

            const sphere2 = new THREE.Mesh(ballGeometry, mat2);
            sphere2.position.set(Math.cos(angle + Math.PI) * radius, y, Math.sin(angle + Math.PI) * radius);
            dnaGroup.add(sphere2);

            const stick = new THREE.Mesh(stickGeometry, stickMat);
            stick.position.set(0, y, 0);
            stick.rotation.z = Math.PI / 2;
            stick.rotation.y = -angle;
            dnaGroup.add(stick);
        }

        scene.add(dnaGroup);

        const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
        scene.add(ambientLight);

        const pointLight1 = new THREE.PointLight(0x00d4ff, 1, 100);
        pointLight1.position.set(10, 10, 10);
        scene.add(pointLight1);

        const pointLight2 = new THREE.PointLight(0xff00ff, 1, 100);
        pointLight2.position.set(-10, -10, 10);
        scene.add(pointLight2);

        let mouseX = 0, mouseY = 0;
        const handleMouseMove = (event: MouseEvent) => {
            mouseX = (event.clientX - width / 2) / (width / 2);
            mouseY = (event.clientY - height / 2) / (height / 2);
        };
        window.addEventListener('mousemove', handleMouseMove);

        const handleResize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            renderer.setSize(width, height);
        };
        window.addEventListener('resize', handleResize);

        const velocity = { x: 0.01, y: 0.008, z: 0.005 };
        const position = { x: 0, y: 0, z: 0 };
        let rafId: number;

        const animate = () => {
            rafId = requestAnimationFrame(animate);

            dnaGroup.rotation.y += 0.02;
            dnaGroup.rotation.z += 0.005;

            position.x += velocity.x;
            position.y += velocity.y;

            if (Math.abs(position.x) > 5) velocity.x *= -1;
            if (Math.abs(position.y) > 3) velocity.y *= -1;

            dnaGroup.position.x = position.x;
            dnaGroup.position.y = position.y;

            camera.position.x += (mouseX * 5 - camera.position.x) * 0.05;
            camera.position.y += (-mouseY * 5 - camera.position.y) * 0.05;
            camera.lookAt(dnaGroup.position);

            renderer.render(scene, camera);
        };

        animate();

        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('resize', handleResize);
            if (container) {
                container.removeChild(renderer.domElement);
            }
            renderer.dispose();
            scene.clear();
        };
    }, []);

    // z-index: 0 ensures it sits behind content but over the very background
    // opacity is reduced so it doesn't distract too much
    return <div ref={containerRef} className="fixed inset-0 w-full h-full pointer-events-none opacity-40 z-0" />;
}
