const express = require('express');
const cors = require('cors');
const { Gateway, Wallets } = require('fabric-network');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve static files from public folder

const PORT = process.env.PORT || 3000;

// Paths
const ccpPath = path.resolve(__dirname, '..', 'fabric-samples', 'test-network', 'organizations', 'peerOrganizations', 'org1.example.com', 'connection-org1.json');
const walletPath = path.join(process.cwd(), 'wallet');

// Middleware to log requests
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// Helper function to get contract
async function getContract() {
    try {
        const ccp = JSON.parse(fs.readFileSync(ccpPath, 'utf8'));
        const wallet = await Wallets.newFileSystemWallet(walletPath);

        const identity = await wallet.get('appUser');
        if (!identity) {
            throw new Error('User identity "appUser" not found in wallet. Run enrollAdmin.js and registerUser.js first.');
        }

        const gateway = new Gateway();
        await gateway.connect(ccp, {
            wallet,
            identity: 'appUser',
            discovery: { enabled: true, asLocalhost: true }
        });

        const network = await gateway.getNetwork('mychannel');
        const contract = network.getContract('evoting');

        return { contract, gateway };
    } catch (error) {
        console.error('Failed to get contract:', error);
        throw error;
    }
}

// ============================================================================
// HEALTH & STATUS ENDPOINTS
// ============================================================================

app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        message: 'E-Voting API is running',
        timestamp: new Date().toISOString()
    });
});

app.get('/api/status', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('GetVotingResults');
        await gateway.disconnect();
        
        const data = JSON.parse(result.toString());
        res.json({
            success: true,
            blockchain: 'connected',
            totalVoters: data.totalVoters,
            totalCandidates: data.candidates.length,
            totalVotes: data.totalVotes,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            blockchain: 'disconnected',
            error: error.message 
        });
    }
});

// ============================================================================
// INITIALIZATION ENDPOINTS
// ============================================================================

app.post('/api/init', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        await contract.submitTransaction('InitLedger');
        await gateway.disconnect();
        
        res.json({ 
            success: true, 
            message: 'Ledger initialized successfully with sample data',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Init error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// ============================================================================
// VOTER ENDPOINTS
// ============================================================================

// Register a new voter
app.post('/api/voters', async (req, res) => {
    try {
        const { voterID, name } = req.body;
        
        if (!voterID || !name) {
            return res.status(400).json({ 
                success: false, 
                error: 'voterID and name are required' 
            });
        }

        const { contract, gateway } = await getContract();
        await contract.submitTransaction('RegisterVoter', voterID, name);
        await gateway.disconnect();
        
        res.json({ 
            success: true, 
            message: 'Voter registered successfully', 
            data: { voterID, name },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Register voter error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get all voters
app.get('/api/voters', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('GetAllVoters');
        await gateway.disconnect();
        
        const voters = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            count: voters.length,
            data: voters,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get voters error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get single voter by ID
app.get('/api/voters/:id', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('QueryVoter', req.params.id);
        await gateway.disconnect();
        
        const voter = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            data: voter,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get voter error:', error);
        res.status(404).json({ 
            success: false, 
            error: `Voter ${req.params.id} not found` 
        });
    }
});

// Check if voter has voted
app.get('/api/voters/:id/status', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('QueryVoter', req.params.id);
        await gateway.disconnect();
        
        const voter = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            voterID: voter.voterID,
            name: voter.name,
            hasVoted: voter.hasVoted,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Voter status error:', error);
        res.status(404).json({ 
            success: false, 
            error: `Voter ${req.params.id} not found` 
        });
    }
});

// ============================================================================
// CANDIDATE ENDPOINTS
// ============================================================================

// Register a new candidate
app.post('/api/candidates', async (req, res) => {
    try {
        const { candidateID, name } = req.body;
        
        if (!candidateID || !name) {
            return res.status(400).json({ 
                success: false, 
                error: 'candidateID and name are required' 
            });
        }

        const { contract, gateway } = await getContract();
        await contract.submitTransaction('RegisterCandidate', candidateID, name);
        await gateway.disconnect();
        
        res.json({ 
            success: true, 
            message: 'Candidate registered successfully', 
            data: { candidateID, name },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Register candidate error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get all candidates
app.get('/api/candidates', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('GetAllCandidates');
        await gateway.disconnect();
        
        const candidates = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            count: candidates.length,
            data: candidates,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get candidates error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get single candidate by ID
app.get('/api/candidates/:id', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('QueryCandidate', req.params.id);
        await gateway.disconnect();
        
        const candidate = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            data: candidate,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get candidate error:', error);
        res.status(404).json({ 
            success: false, 
            error: `Candidate ${req.params.id} not found` 
        });
    }
});

// ============================================================================
// VOTING ENDPOINTS
// ============================================================================

// Cast a vote
app.post('/api/vote', async (req, res) => {
    try {
        const { voterID, candidateID } = req.body;
        
        if (!voterID || !candidateID) {
            return res.status(400).json({ 
                success: false, 
                error: 'voterID and candidateID are required' 
            });
        }

        const { contract, gateway } = await getContract();
        await contract.submitTransaction('CastVote', voterID, candidateID);
        await gateway.disconnect();
        
        res.json({ 
            success: true, 
            message: 'Vote cast successfully!',
            data: { voterID, candidateID },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Cast vote error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// ============================================================================
// RESULTS & ANALYTICS ENDPOINTS
// ============================================================================

// Get voting results
app.get('/api/results', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('GetVotingResults');
        await gateway.disconnect();
        
        const results = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            data: results,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get results error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get all assets (voters + candidates + summary)
app.get('/api/assets', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('GetAllAssets');
        await gateway.disconnect();
        
        const assets = JSON.parse(result.toString());
        res.json({ 
            success: true, 
            data: assets,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get assets error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Get winner (candidate with most votes)
app.get('/api/results/winner', async (req, res) => {
    try {
        const { contract, gateway } = await getContract();
        const result = await contract.evaluateTransaction('GetVotingResults');
        await gateway.disconnect();
        
        const results = JSON.parse(result.toString());
        
        if (results.candidates.length === 0) {
            return res.json({ 
                success: true, 
                message: 'No candidates registered',
                data: null 
            });
        }

        const winner = results.candidates.reduce((prev, current) => 
            (prev.voteCount > current.voteCount) ? prev : current
        );

        const percentage = results.totalVotes > 0 
            ? ((winner.voteCount / results.totalVotes) * 100).toFixed(2) 
            : 0;

        res.json({ 
            success: true, 
            data: {
                ...winner,
                percentage: parseFloat(percentage),
                totalVotes: results.totalVotes
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Get winner error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

// 404 handler
app.use((req, res) => {
    res.status(404).json({ 
        success: false, 
        error: 'Endpoint not found',
        path: req.path
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error:', err);
    res.status(500).json({ 
        success: false, 
        error: 'Internal server error',
        message: err.message
    });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
    console.log('='.repeat(70));
    console.log('🗳️  E-VOTING SYSTEM - REST API SERVER');
    console.log('='.repeat(70));
    console.log(`🚀 Server running on: http://localhost:${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`🌐 Web interface: http://localhost:${PORT}`);
    console.log('='.repeat(70));
    console.log('📝 Available API Endpoints:');
    console.log('');
    console.log('   INITIALIZATION:');
    console.log('   POST   /api/init                    - Initialize ledger with sample data');
    console.log('');
    console.log('   VOTERS:');
    console.log('   POST   /api/voters                  - Register a new voter');
    console.log('   GET    /api/voters                  - Get all voters');
    console.log('   GET    /api/voters/:id              - Get voter by ID');
    console.log('   GET    /api/voters/:id/status       - Check if voter has voted');
    console.log('');
    console.log('   CANDIDATES:');
    console.log('   POST   /api/candidates              - Register a new candidate');
    console.log('   GET    /api/candidates              - Get all candidates');
    console.log('   GET    /api/candidates/:id          - Get candidate by ID');
    console.log('');
    console.log('   VOTING:');
    console.log('   POST   /api/vote                    - Cast a vote');
    console.log('');
    console.log('   RESULTS:');
    console.log('   GET    /api/results                 - Get voting results');
    console.log('   GET    /api/results/winner          - Get current winner');
    console.log('   GET    /api/assets                  - Get all assets (voters + candidates)');
    console.log('');
    console.log('   SYSTEM:');
    console.log('   GET    /health                      - API health check');
    console.log('   GET    /api/status                  - System status');
    console.log('='.repeat(70));
});