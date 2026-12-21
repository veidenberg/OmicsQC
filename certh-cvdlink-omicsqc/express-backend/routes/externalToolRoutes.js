var express = require('express');
const { authenticateToken, requireRole, requireAnyRole } = require('../services/authServices');
var router = express.Router();
const ApiResponse = require('../services/ApiResponse')
const fs = require('fs/promises');
const path = require('path');
const EXTERNAL_TOOLS_DIR = path.join(__dirname, '..', 'external-tools');
const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

//Ideally this would also do the role check before returning anything, limit the image size with the backend to avoid extra loads 
// since base64 can't be cached by the browser it gets loaded everytime the user clicks refresh buuuuuuuut
// the other solution is turning them into urls but that requires more work than intended for a LAN setup
// if we ever go internet/public, we might have to re-engineer this part of the app (that's a note for the future, hope it doesn't bite us)
async function loadExternalTools() {
    const entries = await fs.readdir(EXTERNAL_TOOLS_DIR, { withFileTypes: true });
    const jsonFiles = entries.filter(e => e.isFile() && e.name.endsWith('.json'));

    const tools = await Promise.all(jsonFiles.map(async (file) => {
        try {
            const raw = await fs.readFile(path.join(EXTERNAL_TOOLS_DIR, file.name), 'utf8');
            const tool = JSON.parse(raw);
            tool.image = tool.image ? await imageToDataUri(tool.image, tool.name) : null;
            return tool;
        } catch (err) {
            console.warn(`external-tools skipped ${file.name}: ${err.message}`);
            return null;
        }
    }));
    return tools.filter(t => t && t.enabled !== false);
}

async function imageToDataUri(imagePath, toolName) {
    try {
        const fullPath = path.resolve(EXTERNAL_TOOLS_DIR, imagePath);
        const mime = IMAGE_TYPES[path.extname(fullPath).toLowerCase()] || 'application/octet-stream';
        const file = await fs.readFile(fullPath);
        return `data:${mime};base64,${file.toString('base64')}`;
    } catch (err) {
        console.warn(`[external-tools] "${toolName}" image not loaded: ${err.message}`);
        return null;
    }
}


router.get('/all', async (req, res) => {
    try {
        //grab the user roles from the incoming request
        // const userRoles = req.user?.roles ?? [];
        //include all the tools that the user role appears into
        // const externalTools = (await loadExternalTools()).filter(t =>
        //     Array.isArray(t.roles) && t.roles.some(r => userRoles.includes(r))
        // );
        const externalTools = await loadExternalTools()
        return res.status(200).json(ApiResponse.ok(externalTools, 'External tool list retrieved successfully'))
    } catch (error) {
        console.error('[external-tools] failed to load tools', error);
        return res.status(500).json(ApiResponse.fail('Could not load external tools', 'SERVER_ERROR'));
    }
});

module.exports = router;