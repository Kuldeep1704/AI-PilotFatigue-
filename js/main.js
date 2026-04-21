/**
 * Main Controller Engine
 * Glues Simulation, Pipeline, UI Updates, and Classification rules.
 */

document.addEventListener('DOMContentLoaded', () => {
    PipelineViz.init();
    SystemLog.init();
    SystemLog.info("AIPF Pro loaded. 6-layer architecture ready.");

    const engine = new SimulationEngine();
    let uiUpdateInterval = null;
    let canvasInterval = null;

    // DOM Elements
    const btnSimToggle = document.getElementById('btn-toggle-sim');
    const scenarioBtns = document.querySelectorAll('.scenario-btn');
    const sliderLighting = document.getElementById('slider-lighting');
    const sliderTurb = document.getElementById('slider-turbulence');
    const sliderFusion = document.getElementById('slider-fusion');
    
    const valEar = document.getElementById('val-ear');
    const valMar = document.getElementById('val-mar');
    const valPose = document.getElementById('val-pose');
    const dispEar = document.getElementById('disp-ear');
    const dispHrv = document.getElementById('disp-hrv');
    const dispEda = document.getElementById('disp-eda');

    const fusionWeightVis = document.getElementById('fusion-weight-vision');
    const fusionWeightPhy = document.getElementById('fusion-weight-physio');
    
    const confCircle = document.getElementById('confidence-circle');
    const confVal = document.getElementById('confidence-val');
    const explainList = document.getElementById('explain-list');

    const alertModule = document.getElementById('main-alert-module');
    const alertIcon = document.getElementById('alert-icon-sym');
    const alertTitle = document.getElementById('alert-title');
    const alertMsg = document.getElementById('alert-msg');
    const faceBox = document.getElementById('face-box');
    
    // Canvas for face mesh
    const canvas = document.getElementById('face-landmarks-canvas');
    const ctx = canvas.getContext('2d');
    
    // Initialize WebCam Engine
    const webcamEngine = new WebcamEngine();
    const inputSourceToggle = document.getElementById('input-source-toggle');

    function resizeCanvas() {
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // ---- Canvas Draw Loop ----
    function drawMockLandmarks() {
        // Skip mock drawing if webcam is handling the canvas drawing
        if (webcamEngine.isActive) return;

        if (!engine.isRunning) {
            ctx.clearRect(0,0,canvas.width, canvas.height);
            return;
        }

        ctx.clearRect(0,0,canvas.width, canvas.height);
        
        // Base coordinate (center face) + turbulence shake
        const shakeX = (Math.random() - 0.5) * (engine.metrics.pose * 200 + engine.turbulenceLevel * 0.1);
        const shakeY = (Math.random() - 0.5) * (engine.metrics.pose * 200 + engine.turbulenceLevel * 0.1);
        
        const centerX = canvas.width / 2 + shakeX;
        const centerY = canvas.height / 2 + shakeY;

        // Position bounding box
        faceBox.style.display = 'block';
        faceBox.style.transform = `translate(${shakeX}px, ${shakeY}px)`;

        // Draw 10-15 dots simulating landmarks
        ctx.fillStyle = '#00FF66';
        for(let i=0; i<40; i++) {
            // eye region, mouth region simulated roughly
            const lx = centerX + (Math.random() - 0.5) * 100;
            const ly = centerY + (Math.random() - 0.5) * 120;
            ctx.beginPath();
            ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
        
        if (engine.metrics.ear < 0.25) { // Blink / Closed
            ctx.fillStyle = '#FF3333';
            ctx.fillText("EYES CLOSED", centerX - 30, centerY - 80);
        }
    }

    // ---- Event Listeners ----
    inputSourceToggle.addEventListener('change', (e) => {
        if (e.target.checked) {
            SystemLog.info("Initializing WebCam Interface...");
            webcamEngine.start().then(() => {
                SystemLog.info("WebCam Active. Entering Hybrid Mode.");
            }).catch(err => {
                SystemLog.critical("WebCam access denied or failed.");
                e.target.checked = false;
            });
        } else {
            SystemLog.info("WebCam Disabled. Returning to Simulation.");
            webcamEngine.stop();
        }
    });

    btnSimToggle.addEventListener('click', () => {
        if (!engine.isRunning) {
            SystemLog.info("Initiating L1 Simulation Pipeline...");
            PipelineViz.triggerFlowSequence(() => {
                engine.start();
                PipelineViz.setProcessActive(true);
                btnSimToggle.innerHTML = '<i class="ph ph-stop"></i> Stop Sim';
                btnSimToggle.classList.replace('btn-primary', 'btn-outline');
                startUIUpdate();
                canvasInterval = setInterval(drawMockLandmarks, 100);
            });
        } else {
            engine.stop();
            PipelineViz.setProcessActive(false);
            stopUIUpdate();
            btnSimToggle.innerHTML = '<i class="ph ph-play"></i> Start Sim';
            btnSimToggle.classList.replace('btn-outline', 'btn-primary');
            SystemLog.info("Simulation Terminated.");
            faceBox.style.display = 'none';
            ctx.clearRect(0,0,canvas.width, canvas.height);
            resetAlert();
        }
    });

    scenarioBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Update active styling
            scenarioBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            
            const preset = e.target.dataset.preset;
            SystemLog.info(`Scenario changed to: ${preset.toUpperCase()}`);
            
            // Set engine scenario
            engine.setScenario(preset);
            
            // Update sliders based on preset
            sliderLighting.value = engine.lightingLevel;
            sliderTurb.value = engine.turbulenceLevel;
            document.getElementById('lighting-val').innerText = engine.lightingLevel + '%';
            document.getElementById('turbulence-val').innerText = engine.turbulenceLevel + '%';
        });
    });

    sliderLighting.addEventListener('input', (e) => {
        engine.lightingLevel = e.target.value;
        document.getElementById('lighting-val').innerText = e.target.value + '%';
    });

    sliderTurb.addEventListener('input', (e) => {
        engine.turbulenceLevel = e.target.value;
        document.getElementById('turbulence-val').innerText = e.target.value + '%';
    });

    sliderFusion.addEventListener('input', (e) => {
        const visionWt = parseInt(e.target.value);
        const physioWt = 100 - visionWt;
        fusionWeightVis.innerText = visionWt + '%';
        fusionWeightPhy.innerText = physioWt + '%';
    });

    // ---- Classification & Explainability Logic ----
    let oldState = 'nominal';

    function evaluateFatigueProbability(metrics) {
        // Simple mock classification tree based on fusion weights
        const visionWeight = parseInt(sliderFusion.value) / 100;
        const physioWeight = 1 - visionWeight;

        let visionFatigue = 0;
        let physioFatigue = 0;
        let explanations = [];

        // Vision logic
        if (metrics.ear < 0.20) { visionFatigue += 0.8; explanations.push({ t: "Severe Eye Closure (EAR < 0.20)", a: '+0.8 from Vision', neg: true }); }
        else if (metrics.ear < 0.25) { visionFatigue += 0.4; explanations.push({ t: "Low EAR detected", a: '+0.4 from Vision', neg: true }); }
        else { explanations.push({ t: "EAR Normal", a: '-0.1 base', neg: false }); visionFatigue -= 0.1; }

        if (metrics.pose > 0.05) { visionFatigue += 0.3; explanations.push({ t: "Head nodding detected", a: '+0.3 from Vision', neg: true }); }

        // Physio logic
        if (metrics.hrv > 120) { physioFatigue += 0.6; explanations.push({ t: "Elevated HRV (Stress)", a: '+0.6 from Physio', neg: true }); }
        else if (metrics.hrv > 90) { physioFatigue += 0.2; explanations.push({ t: "Slight HR increase", a: '+0.2 from Physio', neg: true }); }
        else { explanations.push({ t: "HR Normal", a: '-0.1 base', neg: false }); physioFatigue -= 0.1; }

        if (metrics.eda > 2.5) { physioFatigue += 0.5; explanations.push({ t: "EDA spikes (Stress onset)", a: '+0.5 from Physio', neg: true }); }

        // Fusion calculation
        let fusionFatigue = (Math.max(0, visionFatigue) * visionWeight) + (Math.max(0, physioFatigue) * physioWeight);
        fusionFatigue = Math.min(1.0, Math.max(0, fusionFatigue)); // Clamp 0-1

        return {
            probability: fusionFatigue,
            explanations: explanations.slice(0, 3) // Top 3 reasons
        };
    }

    function renderExplainability(explanations) {
        explainList.innerHTML = '';
        explanations.forEach(ex => {
            const li = document.createElement('li');
            li.className = `explain-item ${ex.neg ? 'neg' : 'pos'}`;
            li.innerHTML = `<i class="ph ${ex.neg ? 'ph-warning' : 'ph-check-circle'}"></i> <span>${ex.t} <small>(${ex.a})</small></span>`;
            explainList.appendChild(li);
        });
    }

    let alertHysteresisBuffer = [];
    const hysteresisFrames = 5; // require X consistent frames to change state

    function handleAlerts(prob) {
        let newState = 'nominal';
        if (prob > 0.70) newState = 'severe';
        else if (prob > 0.40) newState = 'mild';
        
        // Hysteresis logic
        const useHysteresis = document.getElementById('toggle-hysteresis').checked;
        if (useHysteresis) {
            alertHysteresisBuffer.push(newState);
            if (alertHysteresisBuffer.length > hysteresisFrames) alertHysteresisBuffer.shift();
            
            // Only change if all buffer frames agree
            const allMatch = alertHysteresisBuffer.every(val => val === newState);
            if (!allMatch) return; // Wait
        }

        if (newState !== oldState) {
            SystemLog.info(`Classifier L5 Triggered Transition: ${oldState.toUpperCase()} -> ${newState.toUpperCase()}`);
            changeAlertUI(newState, prob);
            oldState = newState;
        }
    }

    function changeAlertUI(state, prob) {
        alertModule.classList.remove('status-green', 'status-yellow', 'status-red');
        
        if (state === 'severe') {
            alertModule.classList.add('status-red');
            alertIcon.className = "ph ph-warning-octagon";
            alertTitle.innerText = "SEVERE FATIGUE DETECTED";
            alertMsg.innerText = "Intervention required! Multimodal fusion confirms critical sleepiness (Conf: " + (prob*100).toFixed(1) + "%).";
            SystemLog.critical("L6 ALERT: Severe Fatigue Event Broadcasted.");
        } else if (state === 'mild') {
            alertModule.classList.add('status-yellow');
            alertIcon.className = "ph ph-warning";
            alertTitle.innerText = "MILD FATIGUE DETECTED";
            alertMsg.innerText = "Pilot showing signs of drowsiness. Suggesting increased ventilation/break.";
            SystemLog.warn("L6 ALERT: Mild Fatigue Identified.");
        } else {
            alertModule.classList.add('status-green');
            alertIcon.className = "ph ph-check-circle";
            alertTitle.innerText = "SYSTEM NOMINAL";
            alertMsg.innerText = "Pilot alertness optimal. No intervention required.";
        }
    }

    function resetAlert() {
        changeAlertUI('nominal', 0);
        oldState = 'nominal';
        alertHysteresisBuffer = [];
        confCircle.style.borderTopColor = 'var(--status-green)';
        confVal.innerText = "0%";
    }

    // ---- Loop Updates ----
    function startUIUpdate() {
        uiUpdateInterval = setInterval(() => {
            const m = engine.metrics;
            let finalEar = m.ear;
            let finalMar = m.mar;
            let finalPose = m.pose;

            // Override with real webcam metrics if active and face detected!
            if (webcamEngine.isActive && webcamEngine.metrics.isFaceDetected) {
                finalEar = webcamEngine.metrics.ear;
                finalMar = webcamEngine.metrics.mar;
                finalPose = webcamEngine.metrics.pose;
            }
            
            // HUD
            valEar.innerText = finalEar.toFixed(2);
            valMar.innerText = finalMar.toFixed(2);
            valPose.innerText = finalPose.toFixed(3);
            
            // Metrics Panel
            dispEar.innerText = finalEar.toFixed(2);
            dispHrv.innerText = Math.round(m.hrv);
            dispEda.innerText = m.eda.toFixed(2) + ' μS';

            if (finalEar < 0.25) dispEar.style.color = 'var(--status-red)';
            else dispEar.style.color = '#FFF';

            // Charts
            if (window.updateChartData) {
                window.updateChartData('ear', finalEar);
                window.updateChartData('hrv', m.hrv);
                window.updateChartData('eda', m.eda);
            }

            // Create merged metrics for classification
            const evalMetrics = { ...m, ear: finalEar, mar: finalMar, pose: finalPose };

            // Engine Decision Eval (L5 & L6)
            const evaluation = evaluateFatigueProbability(evalMetrics);
            const probPct = Math.round(evaluation.probability * 100);
            
            confVal.innerText = `${probPct}%`;
            
            // Gauge styling color
            if(probPct > 70) confCircle.style.borderTopColor = 'var(--status-red)';
            else if(probPct > 40) confCircle.style.borderTopColor = 'var(--status-yellow)';
            else confCircle.style.borderTopColor = 'var(--status-green)';

            // Render explanation DOM
            renderExplainability(evaluation.explanations);

            // Handle Alert module logic
            handleAlerts(evaluation.probability);

        }, 100); // 10fps UI updates
    }

    function stopUIUpdate() {
        clearInterval(uiUpdateInterval);
        clearInterval(canvasInterval);
        uiUpdateInterval = null;
        canvasInterval = null;
    }
    
    // Simulate initial L1 settings setup
    engine.setScenario('normal');
});
