const fs = require('fs');

// Read data.json file
const data = JSON.parse(fs.readFileSync('data.json', 'utf8'));

// Extract team names into an array
const teamNames = data.map(team => team.teamName);

console.log('Team Names:');
console.log(teamNames);

// Export the team names if needed
module.exports = teamNames; 