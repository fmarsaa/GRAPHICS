// Space Station & Spaceship Simulator
// Demonstrating the 3 Stages of the Graphics Pipeline:
// 1. Application Stage: Updates physics, AI logic, and user inputs.
// 2. Geometry Stage: Translates coordinates and handles rotations.
// 3. Rasterization Stage: Paints pixels, paths, and gradients on the canvas.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Dashboard Elements
const powerText = document.getElementById("powerText");
const powerFill = document.getElementById("powerFill");
const activeShips = document.getElementById("activeShips");
const dockedShips = document.getElementById("dockedShips");

// Interactive Buttons
const warpBtn = document.getElementById("warpBtn");
const launchBtn = document.getElementById("launchBtn");
const asteroidBtn = document.getElementById("asteroidBtn");

// Simulation State Data (Stage 1: Application Data)
let animationRunning = true;
let warpMode = false;
let stationEnergy = 85.0; // GW
let mouseX = canvas.width / 2;
let mouseY = 100;
let lastTimestamp = 0;
let warpTransitionFactor = 0;

// Collections of active entities
const particles = [];
const asteroids = [];
const ships = [];
const laserBolts = [];

// Math Helpers (Stage 2: Geometry math)
function distance(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

function rand(min, max) {
    return min + Math.random() * (max - min);
}

// Background Starfield Setup (Stage 3: Rasterization data)
const starfield = [];
const STAR_COUNT = 100;
function initStars() {
    for (let i = 0; i < STAR_COUNT; i++) {
        starfield.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            speed: rand(0.5, 2.5),
            brightness: rand(0.4, 0.8),
            size: rand(0.6, 1.6)
        });
    }
}
initStars();

// ----------------------------------------------------------------------------
// OBJECT 1: SUN (Ambient star)
// ----------------------------------------------------------------------------
class Sun {
    constructor(x, y, radius) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.pulse = 0;
    }

    update(dt) {
        // Stage 1: Application (Update pulse animation)
        this.pulse += 0.02 * dt;
    }

    draw() {
        // Stage 3: Rasterization (Draw Sun with radial gradient)
        ctx.save();
        ctx.globalCompositeOperation = "screen";

        const sizeOffset = Math.sin(this.pulse) * 3;
        const outerRad = this.radius * 2.2 + sizeOffset;

        const glow = ctx.createRadialGradient(this.x, this.y, this.radius * 0.4, this.x, this.y, outerRad);
        glow.addColorStop(0, "rgba(255, 255, 255, 1)");
        glow.addColorStop(0.2, "rgba(56, 189, 248, 0.65)");
        glow.addColorStop(0.6, "rgba(56, 189, 248, 0.15)");
        glow.addColorStop(1, "rgba(56, 189, 248, 0)");
        
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(this.x, this.y, outerRad, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + sizeOffset * 0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
const spaceSun = new Sun(130, 110, 36);

// ----------------------------------------------------------------------------
// OBJECT 2: ASTEROID
// ----------------------------------------------------------------------------
class Asteroid {
    constructor(x, y, radius) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.maxHealth = radius * 3.0;
        this.health = this.maxHealth;
        this.rotation = rand(0, Math.PI * 2);
        this.rotSpeed = rand(-0.01, 0.01);
        this.vx = rand(-0.3, 0.3);
        this.vy = rand(-0.3, 0.3);
        
        // Dynamic shape vertices
        this.vertices = [];
        const numSides = 8;
        for (let i = 0; i < numSides; i++) {
            const angle = (i / numSides) * Math.PI * 2;
            const dist = radius * rand(0.8, 1.2);
            this.vertices.push({
                x: Math.cos(angle) * dist,
                y: Math.sin(angle) * dist
            });
        }
    }

    update(dt) {
        // Stage 1: Application (Move asteroids and bounce off walls)
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.rotation += this.rotSpeed * dt;

        if (this.x < this.radius) { this.x = this.radius; this.vx *= -1; }
        if (this.x > canvas.width - this.radius) { this.x = canvas.width - this.radius; this.vx *= -1; }
        if (this.y < this.radius) { this.y = this.radius; this.vy *= -1; }
        if (this.y > canvas.height - this.radius) { this.y = canvas.height - this.radius; this.vy *= -1; }
    }

    draw() {
        // Stage 2: Geometry (Translate and rotate asteroid coordinate space)
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        // Stage 3: Rasterization (Draw the rock shape and health bar)
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1.5;

        ctx.beginPath();
        ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
        for (let i = 1; i < this.vertices.length; i++) {
            ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Draw life bar
        if (this.health < this.maxHealth) {
            const barW = this.radius * 1.6;
            const hpRatio = Math.max(0, this.health / this.maxHealth);
            ctx.fillStyle = "rgba(255,255,255,0.05)";
            ctx.fillRect(this.x - barW/2, this.y - this.radius - 8, barW, 3);
            ctx.fillStyle = "#0ea5e9";
            ctx.fillRect(this.x - barW/2, this.y - this.radius - 8, barW * hpRatio, 3);
        }
    }

    damage(amt, hitX, hitY) {
        this.health -= amt;
        if (Math.random() < 0.35) {
            particles.push(new Particle(
                hitX || this.x, 
                hitY || this.y, 
                rand(-1, 1), 
                rand(-1, 1), 
                rand(1.0, 2.0), 
                "#38bdf8", 
                25
            ));
        }
    }
}

function spawnAsteroid() {
    let attempts = 0;
    while (attempts < 10) {
        const rad = rand(15, 30);
        const ax = rand(rad + 50, canvas.width - rad - 50);
        const ay = rand(rad + 50, canvas.height - rad - 50);
        if (distance(ax, ay, canvas.width/2, canvas.height/2) > 150) {
            asteroids.push(new Asteroid(ax, ay, rad));
            break;
        }
        attempts++;
    }
}
for (let i = 0; i < 3; i++) spawnAsteroid();

// ----------------------------------------------------------------------------
// OBJECT 3: SCOUT SPACESHIP
// ----------------------------------------------------------------------------
const SHIP_STATE = {
    CRUISE: 0,
    MINE: 1,
    DOCK: 2,
    LAUNCHING: 3
};

class Spaceship {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.maxSpeed = rand(2.0, 3.0);
        this.accel = 0.06;
        this.rotation = 0;
        this.color = color || "#0ea5e9";
        this.state = SHIP_STATE.LAUNCHING;
        
        this.targetX = x;
        this.targetY = y - 70;
        this.targetAsteroid = null;
        this.cargo = 0.0;
        this.cargoCapacity = 100.0;
        this.launchTimer = 50;
    }

    update(dt) {
        // Stage 1: Application (Update ship AI behaviors and physics)
        
        // Spawn engine exhaust trail
        if (this.state !== SHIP_STATE.DOCK && Math.random() < 0.35 * dt) {
            const angleOpposite = this.rotation + Math.PI;
            particles.push(new Particle(
                this.x + Math.cos(angleOpposite) * 10,
                this.y + Math.sin(angleOpposite) * 10,
                Math.cos(angleOpposite) * 1.0 + rand(-0.2, 0.2),
                Math.sin(angleOpposite) * 1.0 + rand(-0.2, 0.2),
                rand(1.0, 2.5),
                this.color,
                25
            ));
        }

        switch (this.state) {
            case SHIP_STATE.LAUNCHING:
                this.steerToward(this.targetX, this.targetY, dt);
                this.launchTimer -= dt;
                if (this.launchTimer <= 0) {
                    this.state = SHIP_STATE.CRUISE;
                    this.findNewJob();
                }
                break;

            case SHIP_STATE.CRUISE:
                const distToTarg = distance(this.x, this.y, this.targetX, this.targetY);
                if (distToTarg < 20 || Math.random() < 0.005) {
                    this.findNewJob();
                }
                this.steerToward(this.targetX, this.targetY, dt);
                break;

            case SHIP_STATE.MINE:
                if (!asteroids.includes(this.targetAsteroid)) {
                    this.targetAsteroid = null;
                    this.state = SHIP_STATE.CRUISE;
                    this.findNewJob();
                    break;
                }

                const distToRock = distance(this.x, this.y, this.targetAsteroid.x, this.targetAsteroid.y);
                const hoverDist = this.targetAsteroid.radius + 45;

                if (distToRock > hoverDist + 10) {
                    this.steerToward(this.targetAsteroid.x, this.targetAsteroid.y, dt);
                } else {
                    this.vx *= 0.92;
                    this.vy *= 0.92;
                    
                    const ang = Math.atan2(this.targetAsteroid.y - this.y, this.targetAsteroid.x - this.x);
                    this.rotation = ang;

                    // Mine asteroid resources
                    this.cargo += 0.5 * dt;
                    this.targetAsteroid.damage(0.12 * dt, this.x + Math.cos(ang)*18, this.y + Math.sin(ang)*18);

                    if (this.cargo >= this.cargoCapacity) {
                        this.cargo = this.cargoCapacity;
                        this.state = SHIP_STATE.DOCK;
                    }
                }
                break;

            case SHIP_STATE.DOCK:
                const distToStation = distance(this.x, this.y, canvas.width/2, canvas.height/2);
                if (distToStation < 20) {
                    this.vx = 0;
                    this.vy = 0;
                    this.x = canvas.width / 2;
                    this.y = canvas.height / 2;
                    
                    if (this.cargo > 0) {
                        stationEnergy = Math.min(100.0, stationEnergy + this.cargo * 0.12);
                        this.cargo = 0;
                    }

                    this.state = SHIP_STATE.LAUNCHING;
                    this.launchTimer = 60;
                    this.targetX = canvas.width / 2 + rand(-120, 120);
                    this.targetY = canvas.height / 2 + (Math.random() < 0.5 ? -110 : 110);
                } else {
                    this.steerToward(canvas.width / 2, canvas.height / 2, dt);
                }
                break;
        }

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Auto-orient heading to velocity
        if (this.state !== SHIP_STATE.MINE && (Math.abs(this.vx) > 0.05 || Math.abs(this.vy) > 0.05)) {
            this.rotation = Math.atan2(this.vy, this.vx);
        }
    }

    steerToward(tx, ty, dt) {
        const dx = tx - this.x;
        const dy = ty - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        if (dist > 5) {
            const desVx = (dx / dist) * this.maxSpeed;
            const desVy = (dy / dist) * this.maxSpeed;
            this.vx += (desVx - this.vx) * this.accel * dt;
            this.vy += (desVy - this.vy) * this.accel * dt;
        }
    }

    findNewJob() {
        if (this.cargo >= this.cargoCapacity) {
            this.state = SHIP_STATE.DOCK;
            return;
        }

        if (asteroids.length > 0 && Math.random() < 0.7) {
            let bestRock = asteroids[Math.floor(Math.random() * asteroids.length)];
            if (bestRock) {
                this.state = SHIP_STATE.MINE;
                this.targetAsteroid = bestRock;
                return;
            }
        }

        this.state = SHIP_STATE.CRUISE;
        this.targetX = rand(100, canvas.width - 100);
        this.targetY = rand(100, canvas.height - 100);
    }

    draw() {
        if (this.state === SHIP_STATE.DOCK && distance(this.x, this.y, canvas.width/2, canvas.height/2) < 5) {
            return; // In hangar
        }

        // Stage 2: Geometry (Translate and rotate ship to match travel heading)
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        // Stage 3: Rasterization (Draw the ship body and engine trail)
        ctx.fillStyle = this.color;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -6);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-8, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Draw active laser beam (Rasterization)
        if (this.state === SHIP_STATE.MINE && this.targetAsteroid) {
            ctx.save();
            ctx.globalCompositeOperation = "screen";
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.targetAsteroid.x, this.targetAsteroid.y);
            ctx.stroke();
            ctx.restore();
        }
    }
}

function launchShip(color) {
    ships.push(new Spaceship(canvas.width / 2, canvas.height / 2, color));
}
launchShip("#0ea5e9");
launchShip("#8b5cf6");

// ----------------------------------------------------------------------------
// OBJECT 4: SPACE STATION (THE CITADEL CENTERPIECE)
// ----------------------------------------------------------------------------
class SpaceStation {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.ringRotation = 0;
        this.panelRotation = 0;
        this.turretAngle = 0;
        this.shieldPulse = 0;
        this.shieldHitEffect = 0;
    }

    update(dt) {
        // Stage 1: Application (Aim turret at mouse, calculate panel angle)
        this.ringRotation += 0.003 * dt;
        
        const angleToSun = Math.atan2(spaceSun.y - this.y, spaceSun.x - this.x);
        this.panelRotation = angleToSun + Math.PI / 2;

        this.turretAngle = Math.atan2(mouseY - this.y, mouseX - this.x);

        this.shieldPulse += 0.02 * dt;
        if (this.shieldHitEffect > 0) {
            this.shieldHitEffect -= 0.03 * dt;
        }

        if (warpMode) {
            stationEnergy = Math.max(0, stationEnergy - 0.05 * dt);
        } else {
            stationEnergy = Math.min(100.0, stationEnergy + 0.015 * dt);
        }
    }

    draw() {
        // Stage 2: Geometry (Translate and rotate station parts)
        
        // Spoke ring
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.ringRotation);
        
        // Stage 3: Rasterization (Draw outer ring)
        ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 60, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-60, 0); ctx.lineTo(60, 0);
        ctx.moveTo(0, -60); ctx.lineTo(0, 60);
        ctx.stroke();
        ctx.restore();

        // Solar panels
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.panelRotation);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -15); ctx.lineTo(0, -70);
        ctx.moveTo(0, 15); ctx.lineTo(0, 70);
        ctx.stroke();

        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#0ea5e9";
        ctx.lineWidth = 1;
        
        ctx.fillRect(-12, -70, 24, 20);
        ctx.strokeRect(-12, -70, 24, 20);
        
        ctx.fillRect(-12, 50, 24, 20);
        ctx.strokeRect(-12, 50, 24, 20);
        
        ctx.restore();

        // Center Core Housing
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Core Turret Gun
        ctx.rotate(this.turretAngle);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, -2, 20, 4);
        ctx.restore();

        // Shield Halo
        const totalShieldVal = (this.shieldHitEffect * 0.4) + (Math.sin(this.shieldPulse) * 0.05 + 0.85);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.strokeStyle = `rgba(14, 165, 233, ${0.15 * totalShieldVal})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 76, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    triggerShieldFlash() {
        this.shieldHitEffect = 1.0;
    }
}
const spaceStation = new SpaceStation(canvas.width / 2, canvas.height / 2);

// ----------------------------------------------------------------------------
// OBJECT 5: LASER DEFENSE PLASMA BOLT
// ----------------------------------------------------------------------------
class LaserBolt {
    constructor(x, y, angle) {
        this.x = x;
        this.y = y;
        this.speed = 8.0;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
        this.radius = 3;
        this.life = 100;
    }

    update(dt) {
        // Stage 1: Application (Fly forward and check for asteroid hits)
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;

        for (let i = asteroids.length - 1; i >= 0; i--) {
            const rock = asteroids[i];
            const distToRock = distance(this.x, this.y, rock.x, rock.y);
            
            if (distToRock <= rock.radius + this.radius) {
                rock.damage(12, this.x, this.y);
                
                if (rock.health <= 0) {
                    for (let s = 0; s < 8; s++) {
                        particles.push(new Particle(
                            rock.x, rock.y,
                            rand(-2, 2), rand(-2, 2),
                            rand(1.2, 3.0),
                            "#fbbf24",
                            50
                        ));
                    }
                    asteroids.splice(i, 1);
                    stationEnergy = Math.min(100.0, stationEnergy + 5.0);
                    spawnAsteroid();
                }
                this.life = 0;
                break;
            }
        }
    }

    draw() {
        // Stage 3: Rasterization (Draw glowing plasma dot)
        ctx.save();
        ctx.fillStyle = "#8b5cf6";
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ----------------------------------------------------------------------------
// OBJECT 6: GENERIC DEBRIS/EXHAUST PARTICLE
// ----------------------------------------------------------------------------
class Particle {
    constructor(x, y, vx, vy, size, color, maxLife) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.color = color || "#ffffff";
        this.maxLife = maxLife || 30;
        this.life = this.maxLife;
    }

    update(dt) {
        // Stage 1: Application (Move particle and fade life)
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= 0.98;
        this.vy *= 0.98;
        this.life -= dt;
    }

    draw() {
        // Stage 3: Rasterization (Draw particle dot with opacity)
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ============================================================================
// MAIN GRAPHICS PIPELINE ENGINE CLOCK
// ============================================================================

// Stage 1: Application (Update all logic, physics, and AI)
function applyApplicationStage(dt) {
    if (!animationRunning) return;

    if (warpMode) {
        if (warpTransitionFactor < 1) warpTransitionFactor += 0.05 * dt;
        stationEnergy = Math.max(0, stationEnergy - 0.04 * dt);
    } else {
        if (warpTransitionFactor > 0) warpTransitionFactor -= 0.05 * dt;
    }

    spaceStation.update(dt);
    spaceSun.update(dt);

    activeShips.textContent = ships.filter(s => s.state !== SHIP_STATE.DOCK).length;
    dockedShips.textContent = ships.filter(s => s.state === SHIP_STATE.DOCK).length;
    
    const powerPercent = Math.max(0, Math.min(100, stationEnergy));
    powerText.textContent = `${powerPercent.toFixed(1)}%`;
    powerFill.style.width = `${powerPercent}%`;

    asteroids.forEach(rock => rock.update(dt));
    ships.forEach(ship => ship.update(dt));

    for (let i = laserBolts.length - 1; i >= 0; i--) {
        laserBolts[i].update(dt);
        if (laserBolts[i].life <= 0) laserBolts.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update(dt);
        if (particles[i].life <= 0) particles.splice(i, 1);
    }
}

// Stage 2: Geometry (Calculate star movements)
function applyGeometryStage(timeMs, dt) {
    for (let i = 0; i < starfield.length; i++) {
        const star = starfield[i];
        const speedMultiplier = 1.0 + (warpTransitionFactor * 8.0);
        
        if (warpMode) {
            star.x -= star.speed * speedMultiplier * dt;
        } else {
            star.y += star.speed * 0.04 * dt;
        }

        if (star.x < -20) star.x = canvas.width + 10;
        if (star.y > canvas.height + 10) star.y = -10;
    }
}

// Stage 3: Rasterization (Draw everything to screen)
function applyRasterizationStage() {
    // Draw background
    ctx.fillStyle = "#05070c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw stars
    ctx.save();
    starfield.forEach(star => {
        ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
        if (warpTransitionFactor > 0.05) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${star.brightness * warpTransitionFactor})`;
            ctx.lineWidth = star.size * 0.6;
            ctx.beginPath();
            ctx.moveTo(star.x, star.y);
            ctx.lineTo(star.x + (star.speed * 3.5 * warpTransitionFactor), star.y);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size * 0.7, 0, Math.PI * 2);
            ctx.fill();
        }
    });
    ctx.restore();

    spaceSun.draw();
    asteroids.forEach(rock => rock.draw());
    ships.forEach(ship => ship.draw());
    laserBolts.forEach(bolt => bolt.draw());
    particles.forEach(p => p.draw());
    spaceStation.draw();
    
    // Draw target crosshairs (Rasterization)
    drawTargetSightHUD();
}

function drawTargetSightHUD() {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(spaceStation.x, spaceStation.y, 140, 0, Math.PI * 2);
    ctx.stroke();
    
    if (mouseX > 0 && mouseX < canvas.width && mouseY > 0 && mouseY < canvas.height) {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
        ctx.beginPath();
        ctx.arc(mouseX, mouseY, 10, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(mouseX - 15, mouseY); ctx.lineTo(mouseX - 5, mouseY);
        ctx.moveTo(mouseX + 5, mouseY); ctx.lineTo(mouseX + 15, mouseY);
        ctx.moveTo(mouseX, mouseY - 15); ctx.lineTo(mouseX, mouseY - 5);
        ctx.moveTo(mouseX, mouseY + 5); ctx.lineTo(mouseX, mouseY + 15);
        ctx.stroke();
    }
    ctx.restore();
}

// ----------------------------------------------------------------------------
// INTERACTIVE EVENT LISTENERS & LOOP START (Application & Inputs)
// ----------------------------------------------------------------------------
function loop(timeMs) {
    if (!animationRunning) return;

    if (!lastTimestamp) lastTimestamp = timeMs;
    const dt = (timeMs - lastTimestamp) / (1000 / 60);
    lastTimestamp = timeMs;

    applyApplicationStage(dt);
    applyGeometryStage(timeMs, dt);
    applyRasterizationStage();

    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
});

canvas.addEventListener("mousedown", (e) => {
    if (!animationRunning) return;
    
    const turretTipX = spaceStation.x + Math.cos(spaceStation.turretAngle) * 20;
    const turretTipY = spaceStation.y + Math.sin(spaceStation.turretAngle) * 20;
    
    laserBolts.push(new LaserBolt(turretTipX, turretTipY, spaceStation.turretAngle));

    spaceStation.triggerShieldFlash();
    stationEnergy = Math.max(0, stationEnergy - 0.5);
});

warpBtn.addEventListener("click", () => {
    warpMode = !warpMode;
    if (warpMode) {
        warpBtn.className = "btn-primary active-warp";
        warpBtn.innerHTML = "🌌 Exit Warp Speed";
    } else {
        warpBtn.className = "btn-primary";
        warpBtn.innerHTML = "🌌 Engage Warp Speed";
    }
});

launchBtn.addEventListener("click", () => {
    const colors = ["#0ea5e9", "#8b5cf6", "#fbbf24", "#ec4899", "#10b981"];
    const col = colors[Math.floor(Math.random() * colors.length)];
    launchShip(col);
});

asteroidBtn.addEventListener("click", () => {
    spawnAsteroid();
});