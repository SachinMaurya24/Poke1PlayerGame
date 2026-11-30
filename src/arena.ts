interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export class StadiumArena {
  public radius: number = 430;
  private time: number = 0;
  private centerPulse: number = 0;
  private centerPulseColor: string = '#38bdf8';
  public playerLabel: string = 'CHARIZARD';
  public enemyLabel: string = 'BLASTOISE';
  private motes: AmbientMote[] = [];

  constructor() {
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (this.radius + 40);
      this.motes.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 14,
        size: 1.4 + Math.random() * 2.2,
        alpha: 0.15 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public triggerCenterPulse(color: string = '#facc15', intensity: number = 1) {
    this.centerPulse = Math.min(1.4, Math.max(this.centerPulse, intensity));
    this.centerPulseColor = color;
  }

  public update(dt: number) {
    this.time += dt;
    if (this.centerPulse > 0) {
      this.centerPulse = Math.max(0, this.centerPulse - dt * 2.2);
    }

    for (const m of this.motes) {
      m.x += m.vx * dt + Math.sin(this.time * 1.4 + m.phase) * 5 * dt;
      m.y += m.vy * dt;
      const dist = Math.hypot(m.x, m.y);
      if (dist > this.radius + 60 || m.y < -this.radius - 60) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * this.radius;
        m.x = Math.cos(a) * r;
        m.y = Math.sin(a) * r;
      }
    }
  }

  public draw(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // 1. Deep Stadium Grandstand Surroundings with tiered crowd rings
    const bgGrad = ctx.createRadialGradient(0, 0, this.radius, 0, 0, this.radius + 320);
    bgGrad.addColorStop(0, '#0f172a');
    bgGrad.addColorStop(0.45, '#090f1f');
    bgGrad.addColorStop(1, '#020617');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-1000, -1000, 2000, 2000);

    // Subtle grandstand seating tiers & animated spectator silhouettes
    for (let tier = 0; tier < 3; tier++) {
      const tierR = this.radius + 64 + tier * 36;
      ctx.beginPath();
      ctx.arc(0, 0, tierR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(30, 41, 59, ${0.58 - tier * 0.14})`;
      ctx.lineWidth = 22;
      ctx.stroke();

      // Spectator silhouettes bobbing subtly in the stands
      const count = 42 + tier * 10;
      for (let s = 0; s < count; s++) {
        const angle = (s * Math.PI * 2) / count + tier * 0.15;
        const bob = Math.sin(this.time * 3.2 + s * 1.9 + tier) * 1.8;
        const sr = tierR - 2 + bob;
        const sx = Math.cos(angle) * sr;
        const sy = Math.sin(angle) * sr;
        ctx.fillStyle = s % 5 === 0 ? 'rgba(56, 189, 248, 0.22)' : s % 7 === 0 ? 'rgba(244, 63, 94, 0.2)' : 'rgba(148, 163, 184, 0.14)';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2 - tier * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle crowd camera flashes around outer ring
    for (let i = 0; i < 18; i++) {
      const flashCycle = Math.sin(this.time * 2.1 + i * 3.7);
      if (flashCycle > 0.94) {
        const a = (i * Math.PI * 2) / 18 + Math.sin(i) * 0.2;
        const r = this.radius + 58 + (i % 3) * 32;
        const fx = Math.cos(a) * r;
        const fy = Math.sin(a) * r;
        const flashAlpha = (flashCycle - 0.94) / 0.06;
        ctx.save();
        ctx.fillStyle = `rgba(255, 250, 220, ${flashAlpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 4 + flashAlpha * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Stadium Outer Stone Wall & Glowing Rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 34, 0, Math.PI * 2);
    const wallGrad = ctx.createRadialGradient(0, 0, this.radius - 4, 0, 0, this.radius + 36);
    wallGrad.addColorStop(0, '#0f172a');
    wallGrad.addColorStop(0.25, '#334155');
    wallGrad.addColorStop(0.7, '#1e293b');
    wallGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = wallGrad;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    // Stone wall segmented joints
    const segments = 32;
    for (let i = 0; i < segments; i++) {
      const angle = (i * Math.PI * 2) / segments;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * this.radius, Math.sin(angle) * this.radius);
      ctx.lineTo(Math.cos(angle) * (this.radius + 34), Math.sin(angle) * (this.radius + 34));
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Team-colored stadium LED trim (Red left arc, Blue right arc)
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 8, Math.PI * 0.56, Math.PI * 1.44);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, this.radius + 8, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.75)';
    ctx.stroke();
    ctx.restore();

    // 3. Stadium Ground Floor (Clipped lush turf + clay track + crisp chalk lines)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.clip();

    const arenaGrad = ctx.createRadialGradient(0, -30, 30, 0, 0, this.radius);
    arenaGrad.addColorStop(0, '#2e6b3e');
    arenaGrad.addColorStop(0.62, '#1f4f2c');
    arenaGrad.addColorStop(0.84, '#183d22');
    arenaGrad.addColorStop(0.86, '#7a593a');
    arenaGrad.addColorStop(0.96, '#5c4129');
    arenaGrad.addColorStop(1, '#3b2818');
    ctx.fillStyle = arenaGrad;
    ctx.fill();

    // Mowed turf bands (crisp alternating stadium grass stripes)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let y = -this.radius; y <= this.radius; y += 64) {
      ctx.fillRect(-this.radius, y, this.radius * 2, 32);
    }

    // Subtle concentric dirt track groove
    ctx.beginPath();
    ctx.arc(0, 0, this.radius * 0.91, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 230, 190, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner stadium shadow cast by the stone wall
    const wallShadow = ctx.createRadialGradient(0, 0, this.radius - 26, 0, 0, this.radius);
    wallShadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
    wallShadow.addColorStop(1, 'rgba(2, 6, 23, 0.65)');
    ctx.fillStyle = wallShadow;
    ctx.fillRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2);

    // Crisp chalk battle-field markings
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.58)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius - 60, 0, Math.PI * 2);
    ctx.stroke();

    // Horizontal center divider chalk line
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -(this.radius - 60));
    ctx.lineTo(0, -108);
    ctx.moveTo(0, 108);
    ctx.lineTo(0, this.radius - 60);
    ctx.stroke();

    // Left (1P) & Right (2P) Trainer Battle Boxes
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-295, -90, 95, 180);

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
    ctx.strokeRect(200, -90, 95, 180);

    // 4. Center Pokéball Arena Emblem (with impact-reactive glow ring)
    const pRadius = 104;

    ctx.beginPath();
    ctx.arc(0, 0, pRadius, Math.PI, 0, false);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, pRadius, 0, Math.PI, false);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.22)';
    ctx.fill();

    // Center dividing band
    ctx.beginPath();
    ctx.moveTo(-pRadius, 0);
    ctx.lineTo(pRadius, 0);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.stroke();

    // Outer Pokéball ring
    ctx.beginPath();
    ctx.arc(0, 0, pRadius, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.stroke();

    // Impact-reactive glowing pulse ring
    if (this.centerPulse > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.centerPulse * 0.6;
      ctx.strokeStyle = this.centerPulseColor;
      ctx.lineWidth = 4 + this.centerPulse * 6;
      ctx.shadowColor = this.centerPulseColor;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(0, 0, pRadius + (1 - Math.min(1, this.centerPulse)) * 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Center Pokéball button
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
    ctx.stroke();

    const idleGlow = 0.75 + Math.sin(this.time * 2.5) * 0.15;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(248, 250, 252, ${idleGlow})`;
    ctx.fill();

    // Subtle side trainer labels tucked cleanly below the battle boxes
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(248, 113, 113, 0.38)';
    ctx.fillText(`1P · ${this.playerLabel}`, -247, 108);

    ctx.fillStyle = 'rgba(96, 165, 250, 0.38)';
    ctx.fillText(`CPU · ${this.enemyLabel}`, 247, 108);

    ctx.restore(); // End turf clip

    // 5. Stadium Floodlight Towers & Sweeping Volumetric Beams
    const lightAngles = [
      Math.PI / 4,
      (3 * Math.PI) / 4,
      (5 * Math.PI) / 4,
      (7 * Math.PI) / 4,
    ];

    for (let i = 0; i < lightAngles.length; i++) {
      const la = lightAngles[i];
      const lx = Math.cos(la) * (this.radius + 22);
      const ly = Math.sin(la) * (this.radius + 22);

      // Sweeping volumetric light cone pointed inward
      const sweep = Math.sin(this.time * 0.65 + i * 1.6) * 0.18;
      const inwardAngle = la + Math.PI + sweep;
      const beamLen = 360;
      const halfSpread = 0.24;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamGrad = ctx.createRadialGradient(lx, ly, 8, lx, ly, beamLen);
      beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0.24)');
      beamGrad.addColorStop(0.5, 'rgba(254, 249, 195, 0.08)');
      beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, beamLen, inwardAngle - halfSpread, inwardAngle + halfSpread);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Floodlight housing
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#94a3b8';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fef9c3';
      ctx.shadowColor = '#fef08a';
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /** Draws subtle floating stadium dust/embers on top of the scene for atmospheric depth. */
  public drawAtmosphere(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      const flicker = 0.6 + 0.4 * Math.sin(this.time * 3 + m.phase);
      ctx.globalAlpha = m.alpha * flicker;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export const arena = new StadiumArena();
