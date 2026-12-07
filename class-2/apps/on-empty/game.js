const SHIFT_MINUTES = 18;
const app = {
  phase: 'intro', balance: 140, minutes: SHIFT_MINUTES, jobsDone: 0, lap: 0,
  participantId: null, sessionId: null, sequence: 0, consent: false, dataSaving: false,
  selectedJob: 0, vehicle: 'starter', speed: 2.15, parkingPass: 0,
  forecast: null, actualSearch: 0, actualCost: 0, startedAt: 0,
  car: { x: .31, y: .69, angle: -.20 }, spots: [], block: 1,
  weather: 'clear', zoneIndex: 0, lastToast: 0, driveInput: { x: 0, y: 0 },
  lastChoiceAt: 0, error: ''
};

const jobs = [
  { id: 'market-evening', title: 'Market district drop', destination: 'VESPUCCI', pay: 155, deadline: 11, distance: '0.8 MI', risk: .54 },
  { id: 'pharmacy-night', title: 'Late-night pharmacy run', destination: 'DEL PERRO', pay: 205, deadline: 9, distance: '1.4 MI', risk: .43 },
  { id: 'club-kitchen', title: 'Club kitchen pickup', destination: 'DOWNTOWN', pay: 245, deadline: 8, distance: '2.1 MI', risk: .34 }
];
const zones = ['VESPUCCI · HARBOR DISTRICT', 'DEL PERRO · WEST BLOCK', 'DOWNTOWN · MARKET ROW', 'VESPUCCI · CANAL STREET'];
let cityImage = null;
let job = jobs[0];

function preload() {
  cityImage = loadImage('assets/vespucci-evening.jpg', () => {}, () => { cityImage = null; });
}

function setup() {
  const stage = document.getElementById('p5-stage');
  const canvas = createCanvas(stage.clientWidth || 980, stage.clientHeight || 700);
  canvas.parent('p5-stage');
  canvas.elt.setAttribute('aria-label', 'Isometric parking game. Use WASD or arrow keys to drive.');
  pixelDensity(1);
  textFont('DM Sans');
  createSpots();
  renderActions();
  updateHud();
}

function draw() {
  drawCity();
  if (app.phase === 'drive') {
    moveCar();
    drawParkingSpots();
    drawTraffic();
    drawPlayerCar();
    drawNearbySpotPulse();
  } else {
    drawParkingSpots();
    drawTraffic();
    drawPlayerCar();
  }
  updateSpotButton();
}

function windowResized() {
  const stage = document.getElementById('p5-stage');
  if (stage) resizeCanvas(stage.clientWidth || 980, stage.clientHeight || 700);
}

function drawCity() {
  background('#303a3c');
  if (cityImage) {
    const scale = max(width / cityImage.width, height / cityImage.height);
    const iw = cityImage.width * scale, ih = cityImage.height * scale;
    image(cityImage, (width - iw) / 2, (height - ih) / 2, iw, ih);
  } else {
    drawFallbackCity();
  }
  noStroke();
  fill(7, 13, 19, 35); rect(0, 0, width, height);
  // Subtle lane guidance and street texture anchors over the environment plate.
  stroke(238, 215, 169, 80); strokeWeight(max(1, width * .0012));
  drawingContext.setLineDash([width * .022, width * .019]);
  line(width * .05, height * .72, width * .95, height * .43);
  drawingContext.setLineDash([]);
  noStroke();
  if (app.phase === 'intro') {
    fill(7, 11, 16, 50); rect(0, 0, width, height);
  }
}

function drawFallbackCity() {
  background('#485050');
  noStroke();
  fill('#202a31'); rect(0, 0, width, height * .52);
  fill('#324148'); quad(0, height * .38, width, height * .23, width, height * .93, 0, height);
  fill('#30363a'); quad(0, height * .56, width, height * .38, width, height * .81, 0, height * .99);
  for (let i = 0; i < 7; i++) {
    const x = i * width / 6 - 20, h = height * (.19 + (i % 3) * .04);
    fill(i % 2 ? '#53615f' : '#665a50'); rect(x, height * .34 - h, width * .14, h);
    fill('#f8c478');
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) rect(x + 13 + col * 25, height * .38 - h + row * 29, 8, 11);
  }
  stroke('#eed7a5'); strokeWeight(3); drawingContext.setLineDash([18, 24]);
  line(0, height * .71, width, height * .45); drawingContext.setLineDash([]);
}

function drawParkingSpots() {
  const coords = [[.52,.70],[.65,.66],[.79,.61],[.91,.56]];
  app.spots.forEach((spot, i) => {
    if (!spot.active) return;
    const x = coords[i % coords.length][0] * width;
    const y = coords[i % coords.length][1] * height;
    spot.screenX = x; spot.screenY = y;
    push(); translate(x, y); rotate(-.22);
    noFill(); stroke(249, 223, 168, 165); strokeWeight(2);
    drawingContext.setLineDash([7, 5]); rectMode(CENTER); rect(0, 0, width * .075, height * .066, 4);
    drawingContext.setLineDash([]);
    if (spot.seen) {
      noStroke(); fill(spot.available ? '#69d4b7' : '#e77d52');
      circle(width * .038, -height * .045, 24);
      fill('#11201e'); textAlign(CENTER, CENTER); textStyle(BOLD); textSize(12); text(spot.available ? '✓' : '×', width * .038, -height * .045);
    } else {
      noStroke(); fill('#f0bd65'); circle(width * .038, -height * .045, 23);
      fill('#19201e'); textAlign(CENTER, CENTER); textStyle(BOLD); textSize(12); text('P', width * .038, -height * .045);
    }
    pop();
  });
  rectMode(CORNER); textAlign(LEFT, BASELINE); textStyle(NORMAL);
}

function drawTraffic() {
  const traffic = [
    [.15,.73,'#4c7479',-.22], [.42,.64,'#d5c8aa',-.22], [.74,.51,'#3f626b',-.22],
    [.89,.48,'#84715c',-.22]
  ];
  traffic.forEach((c, i) => drawCarSprite(c[0] * width, c[1] * height, c[2], c[3], .66, false, i));
}

function drawPlayerCar() {
  const x = app.car.x * width, y = app.car.y * height;
  drawCarSprite(x, y, app.vehicle === 'starter' ? '#dc6847' : '#d9a64f', app.car.angle, 1, true, 0);
}

function drawCarSprite(x, y, color, angle, size, player, variant) {
  push(); translate(x, y); rotate(angle); scale(size);
  noStroke(); fill(5, 8, 10, 105); ellipse(3, 12, 77, 29);
  // Four wheels and a compact, original hatchback body.
  fill('#141819'); rect(-28, -19, 13, 7, 3); rect(17, -19, 13, 7, 3); rect(-28, 13, 13, 7, 3); rect(17, 13, 13, 7, 3);
  fill(color); rect(-37, -15, 74, 31, 8);
  fill(player ? '#f3865e' : color); quad(-22, -21, 17, -21, 27, -13, -28, -13);
  quad(-28, 13, 27, 13, 17, 20, -22, 20);
  fill('#263d43'); quad(-17, -17, 11, -17, 21, -9, -24, -9);
  fill('#314b50'); quad(-24, 9, 21, 9, 11, 16, -17, 16);
  stroke(255, 225, 184, 150); strokeWeight(1); line(-31, -12, 29, -12); noStroke();
  fill('#f9d792'); rect(32, -11, 5, 7, 2); rect(32, 6, 5, 7, 2);
  fill('#e65a4c'); rect(-37, -10, 4, 6, 1); rect(-37, 6, 4, 6, 1);
  if (player) { fill(255, 218, 132, 45); ellipse(28, 0, 30, 36); }
  pop();
}

function drawNearbySpotPulse() {
  if (app.phase !== 'drive') return;
  const spot = nearestSpot();
  if (!spot) return;
  const pulse = 10 + sin(frameCount * .13) * 4;
  noFill(); stroke('#75f1d0'); strokeWeight(3); circle(spot.screenX, spot.screenY, pulse + 21);
  noStroke(); fill('#10221f'); rect(spot.screenX - 47, spot.screenY - 44, 94, 22, 4);
  fill('#bff6e9'); textAlign(CENTER, CENTER); textStyle(BOLD); textSize(10); text('E  ·  CHECK SPOT', spot.screenX, spot.screenY - 33);
  textAlign(LEFT, BASELINE); textStyle(NORMAL);
}

function moveCar() {
  const dx = app.driveInput.x, dy = app.driveInput.y;
  if (!dx && !dy) return;
  const boost = app.vehicle === 'fast' ? 1.42 : 1;
  const stride = app.speed * boost;
  app.car.x = constrain(app.car.x + dx * stride / width, .08, .95);
  app.car.y = constrain(app.car.y + dy * stride / height, .43, .86);
  if (dx || dy) app.car.angle = atan2(dy, dx) - .12;
  if (frameCount % 14 === 0) updateSpotButton();
}

function keyPressed() {
  const k = key.toLowerCase();
  if (k === 'a' || keyCode === LEFT_ARROW) app.driveInput.x = -1;
  if (k === 'd' || keyCode === RIGHT_ARROW) app.driveInput.x = 1;
  if (k === 'w' || keyCode === UP_ARROW) app.driveInput.y = -1;
  if (k === 's' || keyCode === DOWN_ARROW) app.driveInput.y = 1;
  if (k === 'e' && app.phase === 'drive') tryNearbySpot();
  if (keyCode === 32 && app.phase === 'drive') tryNearbySpot();
  return false;
}

function keyReleased() {
  const k = key.toLowerCase();
  if ((k === 'a' && app.driveInput.x < 0) || (k === 'd' && app.driveInput.x > 0) ||
      (keyCode === LEFT_ARROW && app.driveInput.x < 0) || (keyCode === RIGHT_ARROW && app.driveInput.x > 0)) app.driveInput.x = 0;
  if ((k === 'w' && app.driveInput.y < 0) || (k === 's' && app.driveInput.y > 0) ||
      (keyCode === UP_ARROW && app.driveInput.y < 0) || (keyCode === DOWN_ARROW && app.driveInput.y > 0)) app.driveInput.y = 0;
  return false;
}

function createSpots() {
  const risk = jobs[app.selectedJob]?.risk || .5;
  app.spots = [0,1,2,3].map((_, i) => ({
    id: `${app.block}-${i + 1}`, active: true, seen: false,
    probability: constrain(risk + (.12 - i * .08) + random(-.12, .12) - (app.weather === 'rain' ? .08 : 0), .12, .82),
    available: false, screenX: 0, screenY: 0
  }));
  app.car.x = .31; app.car.y = .69; app.car.angle = -.2;
}

function nearestSpot() {
  let best = null, bestD = Infinity;
  app.spots.forEach(spot => {
    if (!spot.active) return;
    const d = dist(app.car.x * width, app.car.y * height, spot.screenX || 0, spot.screenY || 0);
    if (d < bestD) { best = spot; bestD = d; }
  });
  return best && bestD < min(width * .105, 105) ? best : null;
}

function updateSpotButton() {
  const buttonEl = document.getElementById('try-spot-button');
  if (buttonEl) buttonEl.disabled = !nearestSpot();
  const hint = document.getElementById('world-hint');
  if (hint && app.phase === 'drive') hint.innerHTML = nearestSpot() ? '<kbd>E</kbd> CHECK THE SPACE <span>·</span> CHANCE IS HIDDEN' : '<kbd>W A S D</kbd> DRIVE <span>·</span> GET CLOSE TO A <kbd>P</kbd> SPACE';
}

function updateHud() {
  document.getElementById('wallet').textContent = `$${app.balance}`;
  document.getElementById('shift-time').textContent = `${String(app.minutes).padStart(2,'0')}:00`;
  document.getElementById('vehicle-label').textContent = app.vehicle === 'fast' ? 'CUSTOM COUPE' : 'DINKA BLISTA';
  document.getElementById('jobs-done').textContent = String(app.jobsDone).padStart(2,'0');
  document.getElementById('job-title').textContent = job.title;
  document.getElementById('job-distance').textContent = job.distance;
  document.getElementById('job-pay').textContent = `$${job.pay}`;
  document.getElementById('job-deadline').textContent = `${job.deadline} MIN`;
  document.getElementById('job-zone').textContent = job.destination;
  document.getElementById('connection-state').textContent = app.dataSaving ? 'RESEARCH CONNECTED' : 'LOCAL BUILD';
}

function setPanel(phase, title, copy, label, note='') {
  app.phase = phase;
  app.lastChoiceAt = performance.now();
  document.getElementById('headline').innerHTML = title;
  document.getElementById('body-copy').textContent = copy;
  document.getElementById('phase-label').textContent = label;
  document.getElementById('decision-note').textContent = note;
  document.getElementById('chapter-mark').textContent = String(app.jobsDone + 1).padStart(2,'0');
  const hint = document.getElementById('world-hint');
  hint.style.display = phase === 'drive' ? 'block' : 'none';
  const research = document.getElementById('research-note');
  research.style.display = ['intro','job','forecast'].includes(phase) ? 'flex' : 'none';
  document.getElementById('job-card').style.display = ['intro','job','forecast','drive','parked'].includes(phase) ? 'block' : 'none';
  renderActions();
}

function gameButton(title, detail, callback, primary=false, disabled=false, className='') {
  const el = document.createElement('button');
  el.type = 'button'; el.className = `game-button ${primary ? 'primary' : ''} ${className}`.trim();
  el.disabled = disabled;
  const main = document.createElement('span'); main.className = 'main'; main.textContent = title;
  const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = detail || '';
  el.append(main, sub); el.addEventListener('click', callback); return el;
}

function renderActions() {
  const box = document.getElementById('actions'); box.replaceChildren();
  if (app.phase === 'intro') {
    const consent = document.createElement('label'); consent.className = 'consent';
    consent.innerHTML = '<input id="consent-check" type="checkbox"><span>I agree to anonymous research recording of my game choices and decision times. No name, email, GPS or contacts.</span>';
    box.append(consent);
    box.append(gameButton('START CAREER', '18 MIN · $140 · RESEARCH MODE', startCareer, true));
    box.append(gameButton('HOW TO PLAY', 'DRIVE · PREDICT · PARK · DELIVER', showHowTo));
  } else if (app.phase === 'job') {
    const p = document.createElement('p'); p.textContent = 'Pick a delivery. Better pay means a tighter window or a harder parking district.'; box.append(p);
    jobs.forEach((candidate, i) => {
      const b = gameButton(`${candidate.title}`, `$${candidate.pay} · ${candidate.deadline} MIN · ${candidate.destination}`, () => selectJob(i), i === app.selectedJob, false, 'choice-button');
      b.querySelector('.main').classList.add('main'); box.append(b);
    });
    box.append(gameButton('LOCK CONTRACT', 'MAKE YOUR PARKING CALL NEXT', acceptJob, true));
  } else if (app.phase === 'forecast') {
    const p = document.createElement('p'); p.textContent = 'Before you move, call it. Your estimate affects the end-of-job bonus. The street odds stay hidden.'; box.append(p);
    box.append(gameButton('I’LL FIND A SPOT FAST', 'GUESS · 2 MIN / UNDER $8', () => lockForecast(2,8), true, false, 'choice-button'));
    box.append(gameButton('I’LL TAKE A FEW LOOPS', 'GUESS · 5 MIN / UNDER $18', () => lockForecast(5,18), false, false, 'choice-button'));
    box.append(gameButton('I’LL PAY FOR CERTAINTY', 'GUESS · 4 MIN / ABOUT $25', () => lockForecast(4,25), false, false, 'choice-button'));
  } else if (app.phase === 'drive') {
    const p = document.createElement('p'); p.textContent = `Drive up to a marked curb space and press E. You can also spend time circling or pay for the garage. Block ${app.block} · ${app.weather === 'rain' ? 'Rain is reducing grip.' : 'Traffic is moving.'}`; box.append(p);
    box.append(gameButton('CHECK NEARBY SPACE', 'DRIVE CLOSE FIRST · PRESS E', tryNearbySpot, true, !nearestSpot(), '',));
    box.lastChild.id = 'try-spot-button';
    box.append(gameButton('CIRCLE ONE MORE BLOCK', '−2 MIN · −$5 FUEL · NEW ODDS', searchAgain));
    box.append(gameButton(app.parkingPass > 0 ? 'USE PARKING PASS' : 'TAKE THE GARAGE', app.parkingPass > 0 ? `${app.parkingPass} SHIFTS LEFT · NO PARKING FEE` : '$24 · GUARANTEED SPACE', parkGarage));
  } else if (app.phase === 'parked') {
    const p = document.createElement('p'); p.textContent = 'The car is parked. Make the drop before the client clocks out.'; box.append(p);
    box.append(gameButton('RUN THE DELIVERY', 'WALK THE LAST BLOCK', finishDelivery, true));
    box.append(gameButton('ABANDON THE JOB', '−$22 CANCELLATION FEE', quitJob));
  } else if (app.phase === 'result') {
    box.append(gameButton('OPEN THE GARAGE', 'UPGRADES · PARKING MEMBERSHIP', openUpgrades, true));
    box.append(gameButton('NEXT CONTRACT', 'BACK TO THE DISPATCH BOARD', nextJob));
    box.append(gameButton('END CAREER', 'VIEW THE RESEARCH RECEIPT', endCareer));
  } else if (app.phase === 'upgrade') {
    const p = document.createElement('p'); p.textContent = 'A little money now can change the next parking bet. Choose one upgrade, or keep the cash.'; box.append(p);
    box.append(gameButton('MONTHLY PARKING PASS', '$90 · FREE GARAGE ENTRY FOR 3 SHIFTS', buyPass, true, app.balance < 90, 'choice-button'));
    box.append(gameButton('ENGINE & SUSPENSION', '$170 · MOVE 42% FASTER BETWEEN SPACES', buyEngine, false, app.balance < 170, 'choice-button'));
    box.append(gameButton('SAVE THE CASH', 'TAKE ANOTHER CONTRACT', nextJob));
  } else if (app.phase === 'gameover') {
    box.append(gameButton('VIEW SHIFT RECEIPT', 'SEE HOW THE CAREER COLLAPSED', showReceipt, true));
  } else if (app.phase === 'receipt') {
    box.append(gameButton('START A NEW CAREER', 'NEW ANONYMOUS SESSION', restart, true));
  }
}

async function startCareer() {
  const checkbox = document.getElementById('consent-check');
  if (!checkbox?.checked) { setError('Please agree to anonymous research recording, or do not start this study run.'); return; }
  app.consent = true; app.participantId = crypto.randomUUID(); app.sessionId = crypto.randomUUID(); app.sequence = 0;
  app.balance = 140; app.minutes = SHIFT_MINUTES; app.jobsDone = 0; app.lap = 0; app.parkingPass = 0; app.vehicle = 'starter'; app.speed = 2.15;
  app.startedAt = performance.now(); app.dataSaving = false;
  setStatus('CONNECTING…'); setError('');
  let saveWarning = '';
  try {
    await insert('participants', { id: app.participantId, consent_version: 'v2', self_report: { game_mode: 'parking_career', declared_parking_expectation: 'not_set' } });
    await insert('game_sessions', { id: app.sessionId, participant_id: app.participantId, game_version: 'prototype-2', starting_balance: app.balance, vehicle_id: app.vehicle, scenario_id: job.id });
    app.dataSaving = true; setStatus('RESEARCH SYNC ON');
  } catch (error) {
    app.dataSaving = false; setStatus('LOCAL DEMO');
    saveWarning = 'Supabase did not accept the write. This run stays playable, but its research data will not be saved.';
  }
  updateHud();
  await record('job_selected', { job_id: job.id, pay: job.pay, deadline_minutes: job.deadline, destination_zone: job.destination, selection_latency_ms: 0 });
  setPanel('job','Pick a<br>contract.','Take a delivery that fits your appetite for risk. The parking forecast will affect your bonus.','DISPATCH BOARD · CONTRACTS', saveWarning);
}

function selectJob(index) {
  job = jobs[index]; app.selectedJob = index;
  updateHud();
  record('job_selected', { job_id: job.id, pay: job.pay, deadline_minutes: job.deadline, destination_zone: job.destination, selection_latency_ms: choiceLatency() });
  toast(`${job.destination} CONTRACT SELECTED`);
  setPanel('job','Pick a<br>contract.','Take a delivery that fits your appetite for risk. The parking forecast will affect your bonus.','DISPATCH BOARD · CONTRACTS');
}

function acceptJob() {
  record('job_selected', { job_id: job.id, pay: job.pay, deadline_minutes: job.deadline, destination_zone: job.destination, accepted: true, selection_latency_ms: choiceLatency() });
  setPanel('forecast','Call your<br>parking shot.','Lock in your expectation before you see how the block turns out. A closer forecast earns a cash bonus.','PARKING FORECAST');
}

function lockForecast(minutes, cost) {
  app.forecast = { minutes, cost };
  app.actualSearch = 0; app.actualCost = 0; app.lap = 0; app.block = 1;
  app.weather = random() < .28 ? 'rain' : 'clear';
  record('parking_forecast', { predicted_search_minutes: minutes, predicted_parking_cost: cost, job_id: job.id, selection_latency_ms: choiceLatency() });
  createSpots();
  record('search_started', { zone: job.destination, block: app.block, weather: app.weather, job_id: job.id });
  document.getElementById('objective-kicker').textContent = `CONTRACT · ${job.destination}`;
  document.getElementById('objective-title').textContent = `Find parking. Make the drop.`;
  document.getElementById('objective-subtitle').textContent = app.weather === 'rain' ? 'Rain just rolled in. Watch your approach.' : 'Four curb spaces are in play. Their odds are hidden.';
  setPanel('drive','Get behind<br>the wheel.','Drive up to a marked curb bay and press E. The city will not tell you which space is open.','VESPUCCI · PARKING SEARCH', 'Forecast locked · outcomes differ every run');
  app.driveInput = { x: 0, y: 0 };
}

async function tryNearbySpot() {
  if (app.phase !== 'drive') return;
  const spot = nearestSpot();
  if (!spot) { toast('DRIVE CLOSER TO A MARKED SPACE'); return; }
  app.phase = 'resolving';
  const roll = random();
  spot.available = roll < spot.probability; spot.seen = true;
  app.actualSearch += 2;
  await record('parking_option_seen', { slot_id: spot.id, block: app.block, free_probability_hidden: Number(spot.probability.toFixed(3)), random_roll_hidden: Number(roll.toFixed(3)), outcome: spot.available ? 'available' : 'occupied', weather: app.weather, attempt_no: app.lap + 1 });
  if (spot.available) {
    const cost = app.parkingPass > 0 ? 0 : 12;
    app.actualCost += cost;
    await record('parking_decision', { decision: 'street_space', slot_id: spot.id, result: 'success', search_minutes: app.actualSearch, parking_cost: cost, block: app.block, decision_latency_ms: choiceLatency() });
    if (cost > 0) await spend(cost, 'street_parking');
    else await record('parking_decision', { decision: 'parking_pass_used', slot_id: spot.id, result: 'success', parking_cost: 0 });
    if (app.balance <= 0) return bankrupt();
    app.minutes = Math.max(0, app.minutes - 1); updateHud();
    record('job_started', { job_id: job.id, parking_type: 'street', walking_minutes: 1, remaining_shift_minutes: app.minutes });
    toast('OPEN SPACE · CLEAN PARK');
    document.getElementById('objective-title').textContent = 'You got the spot.';
    document.getElementById('objective-subtitle').textContent = 'One block on foot. The delivery is waiting.';
    setPanel('parked','Nice call.<br>Make the drop.','The space was open. Walk the last block and collect the contract pay.','PARKED · STREET SPACE');
  } else {
    spot.active = false; app.lap++;
    app.minutes = Math.max(0, app.minutes - 2); app.actualCost += 5;
    await spend(5, 'fuel'); updateHud();
    await record('parking_decision', { decision: 'street_space', slot_id: spot.id, result: 'occupied', search_minutes: app.actualSearch, fuel_cost: 5, block: app.block, decision_latency_ms: choiceLatency() });
    if (app.balance <= 0) return bankrupt();
    toast('TAKEN · 2 MINUTES AND $5 GONE');
    setPanel('drive','Someone<br>beat you to it.','The bay was occupied. The search cost two minutes and fuel. Try another marked space, circle, or buy certainty at the garage.','OCCUPIED · SEARCH CONTINUES');
  }
  updateHud();
}

async function searchAgain() {
  if (app.phase !== 'drive') return;
  app.phase = 'resolving';
  app.lap++; app.block++; app.actualSearch += 2; app.actualCost += 5;
  app.minutes = Math.max(0, app.minutes - 2); await spend(5, 'fuel');
  await record('parking_decision', { decision: 'continue_search', block: app.block, lap: app.lap, search_minutes: 2, fuel_cost: 5, decision_latency_ms: choiceLatency() });
  if (app.balance <= 0) return bankrupt();
  app.selectedJob = (app.selectedJob + (app.lap % 2 ? 1 : 2)) % jobs.length;
  createSpots();
  toast('NEXT BLOCK · NEW ODDS');
  setPanel('drive','One more<br>block.','The city changed around the next corner. Your car is moving. The next spaces have a different chance of being free.','SEARCH LOOP · BLOCK ' + app.block);
}

async function parkGarage() {
  if (app.phase !== 'drive') return;
  app.phase = 'resolving';
  const fee = app.parkingPass > 0 ? 0 : 24;
  app.actualSearch += 2; app.actualCost += fee;
  app.minutes = Math.max(0, app.minutes - 2);
  if (fee > 0) await spend(fee, 'garage_parking');
  else record('parking_decision', { decision: 'parking_pass_used', result: 'garage', parking_cost: 0 });
  await record('parking_decision', { decision: 'garage', result: 'guaranteed', search_minutes: app.actualSearch, parking_cost: fee, block: app.block, decision_latency_ms: choiceLatency() });
  if (app.balance <= 0) return bankrupt();
  updateHud();
  record('job_started', { job_id: job.id, parking_type: 'garage', walking_minutes: 1, remaining_shift_minutes: app.minutes });
  toast(fee ? 'GARAGE · $24 FOR CERTAINTY' : 'MEMBERSHIP · GARAGE ENTRY INCLUDED');
  document.getElementById('objective-title').textContent = 'Safe spot. Paid for.';
  document.getElementById('objective-subtitle').textContent = 'The uncertain search is over. Deliver the package.';
  setPanel('parked','You bought<br>certainty.','The search is over. Now see if the contract can earn the fee back.','PARKED · GARAGE');
}

async function finishDelivery() {
  if (app.phase !== 'parked') return;
  app.phase = 'resolving';
  app.minutes = Math.max(0, app.minutes - 2);
  const elapsed = SHIFT_MINUTES - app.minutes;
  const lateBy = Math.max(0, elapsed - job.deadline);
  const onTime = lateBy === 0;
  let pay = onTime ? job.pay : Math.max(35, Math.round(job.pay * .48));
  const accuracy = Math.abs(app.actualSearch - app.forecast.minutes) <= 2 && Math.abs(app.actualCost - app.forecast.cost) <= 10;
  const forecastBonus = accuracy ? 30 : 0;
  pay += forecastBonus;
  app.balance += pay; app.jobsDone++;
  updateHud();
  await transaction(pay, 'delivery_income');
  record('job_completed', { job_id: job.id, payout: pay, base_pay: onTime ? job.pay : Math.max(35, Math.round(job.pay * .48)), late: !onTime, late_by_minutes: lateBy, parking_search_minutes: app.actualSearch, parking_cost: app.actualCost, forecast_accurate: accuracy, forecast_bonus: forecastBonus, remaining_shift_minutes: app.minutes });
  if (app.balance <= 0) return bankrupt();
  document.getElementById('objective-title').textContent = onTime ? 'Drop complete.' : 'Client waited.';
  document.getElementById('objective-subtitle').textContent = accuracy ? `Good forecast · +$${forecastBonus} call bonus.` : `Contract paid $${pay}. Your forecast is on the receipt.`;
  toast(`${onTime ? 'ON TIME' : 'LATE'} · $${pay} COLLECTED${accuracy ? ' · +$30 FORECAST BONUS' : ''}`);
  setPanel('result', onTime ? `$${pay}<br>in the bag.` : `Drop made.<br>Pay docked.`, accuracy ? 'Your parking estimate landed close. You earned the forecast bonus.' : 'The contract paid out. See the receipt, upgrade the car, or take another job.', `CONTRACT COMPLETE · ${onTime ? 'ON TIME' : 'LATE'}`);
}

async function quitJob() {
  await spend(22, 'fine');
  await record('job_completed', { job_id: job.id, quit_early: true, cancellation_fee: 22, parking_search_minutes: app.actualSearch, parking_cost: app.actualCost });
  if (app.balance <= 0) return bankrupt();
  setPanel('result','You bailed.<br>It cost you.','The client charged a cancellation fee. Keep the remaining cash alive.','JOB ABANDONED');
}

function openUpgrades() {
  setPanel('upgrade','Make the<br>next bet easier.','Invest in certainty, speed, or neither. A faster car reaches more marked spaces before you commit.','VESPUCCI GARAGE · CAREER UPGRADES');
}

async function buyPass() {
  if (app.balance < 90) return toast('NOT ENOUGH CASH');
  app.phase = 'resolving';
  await spend(90, 'parking_subscription'); app.parkingPass = 3;
  if (app.balance <= 0) return bankrupt();
  await record('subscription_purchased', { product: 'three_shift_parking_pass', price: 90, shifts_remaining: app.parkingPass, decision_latency_ms: choiceLatency() });
  toast('3-SHIFT PARKING PASS ACTIVE');
  setPanel('upgrade','Your next<br>garage is covered.','The pass applies to three upcoming shifts. Free curb parking is still the better bet when you find it.','MEMBERSHIP ACTIVE · 3 SHIFTS');
}

async function buyEngine() {
  if (app.balance < 170) return toast('NOT ENOUGH CASH');
  app.phase = 'resolving';
  await spend(170, 'vehicle_upgrade'); app.vehicle = 'fast'; app.speed = 3.05;
  if (app.balance <= 0) return bankrupt();
  await record('upgrade_purchased', { upgrade_id: 'engine_suspension', price: 170, movement_speed_multiplier: 1.42, decision_latency_ms: choiceLatency() });
  updateHud(); toast('ENGINE UPGRADE INSTALLED');
  setPanel('upgrade','Built for the<br>next block.','The car now moves 42% faster between spaces. Your steering choices still matter.','VEHICLE UPGRADED · CUSTOM COUPE');
}

function nextJob() {
  if (app.balance <= 0) return bankrupt();
  if (app.parkingPass > 0) app.parkingPass--;
  job = jobs[(app.jobsDone + app.selectedJob) % jobs.length];
  app.selectedJob = jobs.indexOf(job);
  app.minutes = SHIFT_MINUTES; app.block++; app.lap = 0; app.forecast = null;
  const nightCost = app.jobsDone > 0 ? 12 : 0;
  if (nightCost) spend(nightCost, 'fuel');
  if (app.balance <= 0) return bankrupt();
  createSpots(); updateHud();
  record('job_selected', { job_id: job.id, pay: job.pay, deadline_minutes: job.deadline, destination_zone: job.destination, dispatch_round: app.jobsDone + 1 });
  setPanel('job','The city<br>keeps moving.','The next night has a fresh clock and a small running cost. Pick a contract that can keep the career alive.','NIGHT SHIFT · ' + String(app.jobsDone + 1).padStart(2,'0'));
}

function bankrupt() {
  app.balance = 0; app.driveInput = { x: 0, y: 0 }; updateHud();
  record('shift_ended', { reason: 'bankrupt', ending_balance: 0, jobs_completed: app.jobsDone, parking_search_minutes: app.actualSearch, parking_cost: app.actualCost });
  document.getElementById('objective-kicker').textContent = 'CAREER OVER · WALLET EMPTY';
  document.getElementById('objective-title').textContent = 'The city takes the car.';
  document.getElementById('objective-subtitle').textContent = 'Every parking call is on the receipt.';
  setPanel('gameover','No cash.<br>No next shift.','The money ran out. Your run summary shows the cost, time and outcomes behind the end.','GAME OVER · CAREER ENDED');
}

function endCareer() {
  record('shift_ended', { reason: 'abandoned', ending_balance: app.balance, jobs_completed: app.jobsDone, parking_search_minutes: app.actualSearch, parking_cost: app.actualCost });
  showReceipt();
}

function showReceipt() {
  const expected = app.forecast ? `${app.forecast.minutes} min / $${app.forecast.cost}` : 'No forecast';
  const actual = `${app.actualSearch} min / $${app.actualCost}`;
  setPanel('receipt','The city<br>kept score.','Your run recorded each forecast, parking attempt, time and cost. These are choices inside the game, not real-world location tracking.','CAREER RECEIPT', `FORECAST ${expected} · ACTUAL ${actual} · JOBS ${app.jobsDone} · CASH $${app.balance}`);
}

function restart() {
  app.phase = 'intro'; app.balance = 140; app.minutes = SHIFT_MINUTES; app.jobsDone = 0; app.lap = 0;
  app.participantId = null; app.sessionId = null; app.sequence = 0; app.consent = false; app.dataSaving = false;
  app.selectedJob = 0; app.vehicle = 'starter'; app.speed = 2.15; app.parkingPass = 0; app.forecast = null; app.actualSearch = 0; app.actualCost = 0; app.block = 1;
  job = jobs[0]; createSpots(); updateHud();
  document.getElementById('objective-kicker').textContent = 'NIGHT SHIFT · LOS SANTOS';
  document.getElementById('objective-title').textContent = 'Find a way to stay afloat.';
  document.getElementById('objective-subtitle').textContent = 'A city that charges you for every minute.';
  setPanel('intro','The meter<br>is running.','Take delivery jobs, make your parking calls, and keep enough cash to make it to tomorrow.','CAREER MODE · 01');
}

function showHowTo() {
  document.getElementById('decision-note').textContent = 'Choose a contract, lock a parking forecast, drive near a marked P bay and press E. An open space earns a clean run. An occupied one costs time and fuel. Garage parking is guaranteed but expensive.';
}

async function spend(cost, category) {
  const amount = Math.min(Math.max(0, Math.round(cost)), app.balance);
  if (amount <= 0) return;
  app.balance -= amount; updateHud();
  await transaction(-amount, category);
}

async function transaction(amount, category) {
  if (!app.dataSaving || !app.sessionId || !amount) return;
  const id = crypto.randomUUID();
  try {
    await insert('wallet_transactions', { session_id: app.sessionId, event_id: id, amount: Math.round(amount), category, balance_after: app.balance, game_time_seconds: Math.max(0, (SHIFT_MINUTES - app.minutes) * 60) });
  } catch (error) { markSaveError(error); }
}

async function record(eventType, payload) {
  app.sequence++;
  if (!app.dataSaving || !app.sessionId) return;
  try {
    await insert('game_events', { session_id: app.sessionId, event_id: crypto.randomUUID(), event_type: eventType, sequence_no: app.sequence, game_time_seconds: Math.max(0, (SHIFT_MINUTES - app.minutes) * 60), payload });
    setStatus('RESEARCH SYNC ON');
  } catch (error) { markSaveError(error); }
}

async function insert(table, row) {
  const cfg = window.PARKING_GAME_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.publishableKey || cfg.publishableKey.includes('REPLACE')) throw new Error('Supabase config is missing');
  const response = await fetch(`${cfg.supabaseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: { apikey: cfg.publishableKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row)
  });
  if (!response.ok) throw new Error(`${table}: ${response.status} ${await response.text()}`);
}

function markSaveError(error) {
  app.dataSaving = false; setStatus('NOT SAVED');
  setError('Research sync stopped. The game continues locally; new choices will not be written to Supabase.');
  console.warn('Research write stopped:', error);
}

function choiceLatency() { return Math.max(0, Math.round(performance.now() - app.lastChoiceAt)); }
function setStatus(value) { document.getElementById('save-status').textContent = value; }
function setError(message) { app.error = message; document.getElementById('decision-note').textContent = message; }

function toast(message) {
  const el = document.getElementById('toast'); el.textContent = message; el.classList.add('show');
  app.lastToast = millis();
  setTimeout(() => el.classList.remove('show'), 1750);
}
