const API_URL = 'http://localhost:3000/api';

// ============================================================================
// TAB SWITCHING
// ============================================================================

function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active from all buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected tab
    document.getElementById(tabName).classList.add('active');
    event.target.closest('.tab-btn').classList.add('active');
    
    // Load data for specific tabs
    if (tabName === 'dashboard') loadDashboard();
    if (tabName === 'vote') loadCandidatesForVoting();
    if (tabName === 'voters') loadVoters();
    if (tabName === 'candidates') loadCandidates();
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function showMessage(elementId, message, type) {
    const element = document.getElementById(elementId);
    const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️';
    element.innerHTML = `<div class="message ${type}">${icon} ${message}</div>`;
    setTimeout(() => element.innerHTML = '', 5000);
}

function showLoading(elementId, message = 'Loading...') {
    const element = document.getElementById(elementId);
    element.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>${message}</p>
        </div>
    `;
}

function showEmptyState(elementId, icon, message) {
    const element = document.getElementById(elementId);
    element.innerHTML = `
        <div class="empty-state">
            <div class="icon">${icon}</div>
            <h3>${message}</h3>
        </div>
    `;
}

// ============================================================================
// SYSTEM STATUS
// ============================================================================

async function checkSystemStatus() {
    try {
        const response = await fetch(`${API_URL}/status`);
        const result = await response.json();
        
        const indicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        if (result.success) {
            indicator.className = 'status-indicator status-connected';
            statusText.textContent = 'Blockchain Connected';
        } else {
            indicator.className = 'status-indicator status-disconnected';
            statusText.textContent = 'Blockchain Disconnected';
        }
    } catch (error) {
        const indicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        indicator.className = 'status-indicator status-disconnected';
        statusText.textContent = 'API Offline';
    }
}

// ============================================================================
// DASHBOARD
// ============================================================================

async function loadDashboard() {
    showLoading('dashboard-stats', 'Loading statistics...');
    showLoading('dashboard-results', 'Loading results...');
    
    try {
        // Load results
        const response = await fetch(`${API_URL}/results`);
        const result = await response.json();
        
        if (result.success) {
            const data = result.data;
            
            // Display statistics
            document.getElementById('dashboard-stats').innerHTML = `
                <div class="stat-card">
                    <h4>Total Votes Cast</h4>
                    <div class="value">${data.totalVotes}</div>
                </div>
                <div class="stat-card">
                    <h4>Registered Voters</h4>
                    <div class="value">${data.totalVoters}</div>
                    <div class="subvalue">${data.votedCount} voted</div>
                </div>
                <div class="stat-card">
                    <h4>Voter Turnout</h4>
                    <div class="value">${data.turnoutPercentage.toFixed(1)}%</div>
                </div>
                <div class="stat-card">
                    <h4>Candidates</h4>
                    <div class="value">${data.candidates.length}</div>
                </div>
            `;
            
            // Load and display winner
            await loadWinner();
            
            // Display candidates with results
            let resultsHTML = '<h3 style="margin-top: 30px; margin-bottom: 20px;">📊 Detailed Results</h3>';
            
            if (data.candidates.length === 0) {
                resultsHTML += '<div class="empty-state"><div class="icon">🎯</div><h3>No candidates registered yet</h3></div>';
            } else {
                // Sort candidates by vote count
                const sortedCandidates = [...data.candidates].sort((a, b) => b.voteCount - a.voteCount);
                
                sortedCandidates.forEach((candidate, index) => {
                    const percentage = data.totalVotes > 0 
                        ? (candidate.voteCount / data.totalVotes * 100).toFixed(1) 
                        : 0;
                    
                    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '';
                    
                    resultsHTML += `
                        <div class="card">
                            <h3>
                                ${medal} ${candidate.name}
                                <span style="font-size: 0.9em; font-weight: normal; color: #6b7280;">
                                    #${candidate.candidateID}
                                </span>
                            </h3>
                            <p><strong>Votes:</strong> ${candidate.voteCount}</p>
                            <div class="progress-bar">
                                <div class="progress-fill" style="width: ${percentage}%">
                                    ${percentage}%
                                </div>
                            </div>
                        </div>
                    `;
                });
            }
            
            document.getElementById('dashboard-results').innerHTML = resultsHTML;
        } else {
            document.getElementById('dashboard-stats').innerHTML = 
                `<div class="message error">Failed to load statistics: ${result.error}</div>`;
        }
    } catch (error) {
        document.getElementById('dashboard-stats').innerHTML = 
            `<div class="message error">Error loading dashboard: ${error.message}</div>`;
    }
}

async function loadWinner() {
    try {
        const response = await fetch(`${API_URL}/results/winner`);
        const result = await response.json();
        
        const winnerDiv = document.getElementById('dashboard-winner');
        
        if (result.success && result.data) {
            const winner = result.data;
            winnerDiv.innerHTML = `
                <div class="winner-card">
                    <div class="trophy">🏆</div>
                    <h3>Current Leader</h3>
                    <div style="font-size: 1.8em; font-weight: 700; margin: 15px 0;">
                        ${winner.name}
                    </div>
                    <div class="votes">
                        ${winner.voteCount} votes (${winner.percentage}%)
                    </div>
                </div>
            `;
        } else {
            winnerDiv.innerHTML = '';
        }
    } catch (error) {
        console.error('Error loading winner:', error);
    }
}

// ============================================================================
// VOTING
// ============================================================================

async function loadCandidatesForVoting() {
    try {
        const response = await fetch(`${API_URL}/candidates`);
        const result = await response.json();
        
        const select = document.getElementById('vote-candidate-id');
        select.innerHTML = '<option value="">-- Choose a candidate --</option>';
        
        if (result.success && result.data.length > 0) {
            result.data.forEach(candidate => {
                select.innerHTML += `
                    <option value="${candidate.candidateID}">
                        ${candidate.name} (${candidate.candidateID})
                    </option>
                `;
            });
        }
    } catch (error) {
        console.error('Error loading candidates for voting:', error);
    }
}

document.getElementById('vote-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const voterID = document.getElementById('vote-voter-id').value.trim();
    const candidateID = document.getElementById('vote-candidate-id').value;
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    
    try {
        const response = await fetch(`${API_URL}/vote`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voterID, candidateID })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage('vote-message', '🎉 Vote cast successfully!', 'success');
            e.target.reset();
        } else {
            showMessage('vote-message', result.error, 'error');
        }
    } catch (error) {
        showMessage('vote-message', `Failed to cast vote: ${error.message}`, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>✅</span> Submit Vote';
    }
});

// ============================================================================
// VOTER REGISTRATION
// ============================================================================

document.getElementById('voter-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const voterID = document.getElementById('voter-id').value.trim();
    const name = document.getElementById('voter-name').value.trim();
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering...';
    
    try {
        const response = await fetch(`${API_URL}/voters`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ voterID, name })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage('voter-message', 
                `✅ Voter registered successfully! ID: ${result.data.voterID}`, 
                'success'
            );
            e.target.reset();
        } else {
            showMessage('voter-message', result.error, 'error');
        }
    } catch (error) {
        showMessage('voter-message', `Failed to register voter: ${error.message}`, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>➕</span> Register Voter';
    }
});

// ============================================================================
// CANDIDATE REGISTRATION
// ============================================================================

document.getElementById('candidate-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const candidateID = document.getElementById('candidate-id').value.trim();
    const name = document.getElementById('candidate-name').value.trim();
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Registering...';
    
    try {
        const response = await fetch(`${API_URL}/candidates`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ candidateID, name })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage('candidate-message', 
                `✅ Candidate registered successfully! ID: ${result.data.candidateID}`, 
                'success'
            );
            e.target.reset();
        } else {
            showMessage('candidate-message', result.error, 'error');
        }
    } catch (error) {
        showMessage('candidate-message', `Failed to register candidate: ${error.message}`, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>➕</span> Register Candidate';
    }
});

// ============================================================================
// LOAD ALL VOTERS
// ============================================================================

async function loadVoters() {
    const votersDiv = document.getElementById('voters-list');
    showLoading('voters-list', 'Loading voters...');
    
    try {
        const response = await fetch(`${API_URL}/voters`);
        const result = await response.json();
        
        if (result.success) {
            if (result.data.length === 0) {
                showEmptyState('voters-list', '👥', 'No voters registered yet');
                return;
            }
            
            let html = '';
            result.data.forEach(voter => {
                html += `
                    <div class="card">
                        <h3>
                            ${voter.name}
                            <span class="badge ${voter.hasVoted ? 'badge-success' : 'badge-warning'}">
                                ${voter.hasVoted ? '✅ Voted' : '⏳ Not Voted'}
                            </span>
                        </h3>
                        <p><strong>Voter ID:</strong> ${voter.voterID}</p>
                        <p><strong>Status:</strong> ${voter.hasVoted ? 'Has cast their vote' : 'Has not voted yet'}</p>
                    </div>
                `;
            });
            
            votersDiv.innerHTML = html;
        } else {
            votersDiv.innerHTML = `<div class="message error">${result.error}</div>`;
        }
    } catch (error) {
        votersDiv.innerHTML = `<div class="message error">Failed to load voters: ${error.message}</div>`;
    }
}

// ============================================================================
// LOAD ALL CANDIDATES
// ============================================================================

async function loadCandidates() {
    const candidatesDiv = document.getElementById('candidates-list');
    showLoading('candidates-list', 'Loading candidates...');
    
    try {
        const response = await fetch(`${API_URL}/candidates`);
        const result = await response.json();
        
        if (result.success) {
            if (result.data.length === 0) {
                showEmptyState('candidates-list', '🎯', 'No candidates registered yet');
                return;
            }
            
            // Sort by vote count
            const sortedCandidates = [...result.data].sort((a, b) => b.voteCount - a.voteCount);
            
            let html = '';
            sortedCandidates.forEach((candidate, index) => {
                const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '🎯';
                
                html += `
                    <div class="card">
                        <h3>
                            ${medal} ${candidate.name}
                            <span style="font-size: 0.9em; font-weight: normal; color: #6b7280;">
                                Rank: #${index + 1}
                            </span>
                        </h3>
                        <p><strong>Candidate ID:</strong> ${candidate.candidateID}</p>
                        <p><strong>Total Votes:</strong> ${candidate.voteCount}</p>
                    </div>
                `;
            });
            
            candidatesDiv.innerHTML = html;
        } else {
            candidatesDiv.innerHTML = `<div class="message error">${result.error}</div>`;
        }
    } catch (error) {
        candidatesDiv.innerHTML = `<div class="message error">Failed to load candidates: ${error.message}</div>`;
    }
}

// ============================================================================
// INITIALIZATION
// ============================================================================

// Check system status on load and every 30 seconds
checkSystemStatus();
setInterval(checkSystemStatus, 30000);

// Load dashboard on page load
loadDashboard();

// Auto-refresh dashboard every 10 seconds if on dashboard tab
setInterval(() => {
    const dashboardTab = document.getElementById('dashboard');
    if (dashboardTab.classList.contains('active')) {
        loadDashboard();
    }
}, 10000);

console.log('E-Voting System initialized successfully! 🗳️');