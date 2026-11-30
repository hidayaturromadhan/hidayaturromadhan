import fs from 'node:fs';

const username = process.env.GITHUB_USER || 'hidayaturromadhan';
const token = process.env.GITHUB_TOKEN;

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'profile-readme-updater',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

const [userRes, reposRes] = await Promise.all([
  fetch(`https://api.github.com/users/${username}`, { headers }),
  fetch(
    `https://api.github.com/users/${username}/repos?per_page=100&sort=pushed`,
    { headers },
  ),
]);

if (!userRes.ok || !reposRes.ok) {
  throw new Error(
    `GitHub API gagal: user=${userRes.status}, repos=${reposRes.status}`,
  );
}

const user = await userRes.json();
const allRepos = await reposRes.json();

const projectRepos = allRepos.filter(
  (r) => !r.fork && !r.archived && r.name.toLowerCase() !== username.toLowerCase(),
);

const topRepos = projectRepos.slice(0, 8);
const totalStars = projectRepos.reduce(
  (sum, r) => sum + (r.stargazers_count || 0),
  0,
);

const fmtDate = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
  year: 'numeric',
});

const projectLines = topRepos.map((repo) => {
  const updated = fmtDate.format(new Date(repo.pushed_at));
  const lang = repo.language ? ` \`${repo.language}\`` : '';
  const desc = repo.description
    ? repo.description.trim()
    : `Repositori proyek ${repo.language || 'web'}`;
  const live =
    repo.homepage && repo.homepage.startsWith('http')
      ? ` ([Live](${repo.homepage}))`
      : '';
  return `- **[${repo.name}](${repo.html_url})**${lang} — ${desc} *(update ${updated})*${live}`;
});

const langMap = {
  PHP: ['php', 'laravel'],
  Blade: ['php', 'laravel'],
  JavaScript: ['js'],
  TypeScript: ['ts', 'nextjs', 'react'],
  Python: ['python'],
  HTML: ['html'],
  CSS: ['css', 'tailwind'],
  SCSS: ['sass'],
};

const iconSet = new Set();
for (const repo of projectRepos) {
  for (const icon of langMap[repo.language] ?? []) {
    iconSet.add(icon);
  }
}
for (const core of ['mysql', 'git', 'github', 'linux', 'docker']) {
  iconSet.add(core);
}
const iconsQuery = Array.from(iconSet).join(',');

const replaceBlock = (content, marker, body) => {
  const start = `<!-- ${marker}:START -->`;
  const end = `<!-- ${marker}:END -->`;
  const pattern = new RegExp(`${start}[\\s\\S]*?${end}`, 'm');
  if (!pattern.test(content)) {
    throw new Error(`Marker ${start} / ${end} tidak ditemukan di README.md`);
  }
  return content.replace(pattern, `${start}\n${body}\n${end}`);
};

let readme = fs.readFileSync('README.md', 'utf8');

readme = replaceBlock(
  readme,
  'AUTO-SUMMARY',
  `- **Repositori Publik:** ${user.public_repos} | **Total Bintang:** ${totalStars} | **Pengikut:** ${user.followers}`,
);

readme = replaceBlock(readme, 'AUTO-PROJECTS', projectLines.join('\n'));

readme = replaceBlock(
  readme,
  'AUTO-STACK',
  `<p align="center">\n  <img src="https://skillicons.dev/icons?i=${iconsQuery}&perline=8" alt="tech stack" />\n</p>`,
);

fs.writeFileSync('README.md', readme, 'utf8');
console.log(`Updated README.md with ${topRepos.length} projects and ${iconSet.size} icons.`);
