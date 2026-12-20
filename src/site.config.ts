// Site-wide settings. Edit freely: everything here is placeholder copy.
export const site = {
  title: "Dercio's Explanation",
  author: 'Dercio Fernandes',
  tagline: 'Interactive explainers on robotics and robot learning.',
  description:
    'A series of interactive, Distill-style explainers on robotics and robot learning: ROS 2, neural networks, reinforcement and imitation learning, diffusion policies, VLAs, world models and the sim-to-real gap.',
  // Landing-page intro. Placeholder: replace with your own words.
  intro: {
    eyebrow: 'An explainer series by Dercio Fernandes · AI Engineer, Physical AI',
    heading: 'How robots learn, explained with things you can poke at.',
    body: 'I teach robots to perceive, reason and act: teleoperation, RL and imitation-learning policies, and fine-tuned VLAs running on real hardware. This series explains the ideas behind that work, starting from the math, one topic at a time, with figures you can play with instead of just read.',
  },
  links: {
    github: 'https://github.com/DercioFernandes',
    portfolio: 'https://derciofernandes.vercel.app/',
    // Link to your separate robot sim demo project. Empty string hides every sim demo link.
    simDemo: '' as string,
  },
} as const;
