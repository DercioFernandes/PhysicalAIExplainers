// Site-wide settings. Edit freely: everything here is placeholder copy.
export const site = {
  title: "Dercio's Explanation",
  author: 'Dercio Fernandes',
  tagline: 'Interactive explainers on robotics and robot learning.',
  description:
    'A series of interactive, Distill-style explainers on robotics and robot learning: ROS 2, neural networks, reinforcement and imitation learning, diffusion policies, VLAs, world models and the sim-to-real gap.',
  // Landing-page intro. Placeholder: replace with your own words.
  intro: {
    eyebrow: 'An explainer series by Dercio Fernandes',
    heading: 'How robots learn, explained with things you can poke at.',
    body: 'I build Physical AI systems: policies that take pixels and language in and put joint torques out. This series explains the ideas behind them, one topic at a time, with figures you can play with instead of just read. Placeholder text: edit me in src/site.config.ts.',
  },
  links: {
    github: 'https://github.com/DercioFernandes',
    // Placeholder: link to your separate robot sim demo project.
    simDemo: 'https://example.com/robot-sim-demo',
  },
} as const;
