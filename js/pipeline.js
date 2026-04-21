/**
 * UI Animations & Pipeline Flow
 * Handles the Flow visualization (L1 to L6) and basic UI fx.
 */

const PipelineViz = {
    currentStep: 0,
    steps: [],
    lines: [],

    init() {
        this.steps = document.querySelectorAll('.pipeline-step');
        this.lines = document.querySelectorAll('.pipeline-line');
        // Initial state
        this.reset();
    },

    reset() {
        this.steps.forEach(s => s.classList.remove('active', 'processing'));
        this.lines.forEach(l => l.classList.remove('active'));
        this.currentStep = 0;
    },

    // Sequentially animate the pipeline 
    triggerFlowSequence(callback) {
        this.reset();
        let step = 0;
        
        const nextStep = () => {
            if (step >= this.steps.length) {
                if(callback) callback();
                return;
            }
            
            // Activate line if not first
            if (step > 0 && this.lines[step-1]) {
                this.lines[step-1].classList.add('active');
            }
            
            // Activate current step
            this.steps[step].classList.add('active');
            
            if (step < this.steps.length - 1) {
                this.steps[step].classList.add('processing');
            }

            // Remove processing from prev
            if (step > 0) {
                this.steps[step-1].classList.remove('processing');
            }

            step++;
            setTimeout(nextStep, 200); // 200ms per step animation
        };
        
        nextStep();
    },

    setProcessActive(isActive) {
        if(isActive) {
            this.steps.forEach(s => s.classList.add('active'));
            this.lines.forEach(l => l.classList.add('active'));
            // Keep specific nodes pulsing
            this.steps[2].classList.add('processing'); // feature extraction pulsing
            this.steps[4].classList.add('processing'); // classification pulsing
        } else {
            this.reset();
        }
    }
};

const SystemLog = {
    logEl: null,
    
    init() {
        this.logEl = document.getElementById('terminal-log');
        document.getElementById('btn-clear-logs').addEventListener('click', () => {
            this.logEl.innerHTML = '';
            this.info("Logs cleared.");
        });
    },

    _append(msg, type) {
        if (!this.logEl) return;
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        
        const timestamp = new Date().toISOString().substring(11, 23); // HH:MM:SS.mmm
        entry.innerHTML = `[${timestamp}] ${msg}`;
        
        this.logEl.appendChild(entry);
        
        // Auto scroll
        this.logEl.scrollTop = this.logEl.scrollHeight;

        // Keep log size manageable
        while (this.logEl.children.length > 50) {
            this.logEl.removeChild(this.logEl.firstChild);
        }
    },

    info(msg) { this._append(msg, 'info'); },
    warn(msg) { this._append(msg, 'warn'); },
    critical(msg) { this._append(msg, 'crit'); }
};

window.PipelineViz = PipelineViz;
window.SystemLog = SystemLog;
