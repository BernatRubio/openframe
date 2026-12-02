// The kinds of Project the Designer can choose from (ADR-0006).
//
// PLACEHOLDER: these values are a first guess, waiting on the real list.
// `value` is what's stored, so changing one later means migrating the Projects that use it.
// Projects with a value that's been removed get a validation error in the Studio.
export const PROJECT_TYPES = [
  {title: 'Installation', value: 'installation'},
  {title: 'Exhibition', value: 'exhibition'},
  {title: 'Publication', value: 'publication'},
  {title: 'Film', value: 'film'},
  {title: 'Performance', value: 'performance'},
  {title: 'Commission', value: 'commission'},
  {title: 'Research', value: 'research'},
] as const
