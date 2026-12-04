import { buildCollection } from './content';

buildCollection().then(data => {
  const categorized = data.projects.filter(project => project.category !== null).length;
  console.log(`Content valid: ${data.projects.length} repositories, ${data.collections.length} collections, ${categorized} categorized.`);
}).catch(error => {
  console.error(error instanceof Error ? error.message : 'Content validation failed');
  process.exitCode = 1;
});
