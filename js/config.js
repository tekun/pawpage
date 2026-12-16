// PawPage configuration. Plain data, edited by hand.
//
// ILLUSTRATIVE PRICES. Each shelter replaces these with the amounts on its own vet invoice.
// Reference: SPCA Selangor published fees (checked 16 Dec 2026, https://www.spca.org.my/what-we-do/spay-neuter/):
//   sterilisation cat RM120, dog RM180, vaccination RM50, deworming RM5.
// "Food for a week" (RM15) is a placeholder with no source; shelters set their own.
export const GOAL_TEMPLATES = [
  { id: 'food', label: 'Food for one week', amountRM: { cat: 15, dog: 15 }, medical: false },
  { id: 'vaccine', label: 'Vaccination', amountRM: { cat: 50, dog: 50 }, medical: true },
  { id: 'deworm', label: 'Deworming', amountRM: { cat: 5, dog: 5 }, medical: true },
  { id: 'sterilise', label: 'Sterilisation', amountRM: { cat: 120, dog: 180 }, medical: true },
];
export const PRICES_NOTE = 'Illustrative amounts based on SPCA Selangor published fees. The shelter replaces them with its own vet invoice.';

// Simulated matching. 1:1 only: Karlan & List (2007, AER) found 2:1 and 3:1 raised no more than 1:1.
export const MATCH = { enabled: true, ratio: 1, capRM: 100, label: 'A demo sponsor matches gifts 1:1 (simulated), up to RM100 per pet' };

// Suggested gift when a goal has no gifts yet; otherwise the median of past gifts is suggested.
export const DEFAULT_GIFT_RM = 15;

export const LIMITS = {
  nameMax: 40,
  descriptionMax: 3000,
  storyMinWords: 0,
  photosMax: 3, // stored (downscaled) photos per pet
  photoDataUrlMax: 120_000, // bytes per stored photo (data URL)
  bodyMax: 450_000, // bytes per API request
  giftMinRM: 1,
  giftMaxRM: 1000,
  invoiceRefMax: 60,
  goalsMax: 6,
};

// Prototype: share texts and cards say payments are simulated. Set false only with a real, licensed payment provider.
export const DEMO_MODE = true;

// Worker persistence is optional. Set to e.g. 'https://pawpage.example.workers.dev' after deploying.
export const API_BASE = '';
