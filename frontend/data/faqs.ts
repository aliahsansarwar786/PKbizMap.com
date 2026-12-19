export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    question: 'What is BizPrimeHub?',
    answer:
      'BizPrimeHub is a free online directory where you can find trusted local businesses in Pakistan, the UAE, and the USA — restaurants, banks, hotels, hospitals, and more.',
  },
  {
    question: 'How do I add my business?',
    answer:
      'Click "Add Business", fill in your business details, and submit. Your listing goes live after a quick review by our team. A small listing fee may apply depending on your region — the exact amount is shown before you submit.',
  },
  {
    question: 'How will customers find my business?',
    answer:
      'Visitors search by name or keyword and filter by country, city, and category — 17 categories to choose from. The more complete your listing (photos, opening hours, contact details), the easier it is to find.',
  },
  {
    question: 'Can customers leave reviews?',
    answer:
      'Yes. Customers can rate and review the businesses they visit. We remove spam and fake reviews so the ratings stay honest.',
  },
  {
    question: 'Is BizPrimeHub a shop? Can I buy things here?',
    answer:
      'No — we are a directory, not a marketplace. Any deal or payment happens directly between you and the business. BizPrimeHub is not responsible for transactions between visitors and businesses.',
  },
  {
    question: 'I found a wrong or fake listing. What should I do?',
    answer:
      'Message us on WhatsApp (the number is on our Contact page) with the business name and what is wrong. Our team reviews every report and removes listings that break the rules.',
  },
];
