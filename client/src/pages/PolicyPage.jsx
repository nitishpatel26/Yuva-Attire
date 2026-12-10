import React from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';

const SUPPORT_EMAIL = 'yuvaattire@gmain.com';
const LAST_UPDATED = 'December 2026';

const policies = {
  'contact-us': {
    title: 'Contact Us',
    intro: 'We are happy to help with orders, sizing, returns or anything else about Yuva Attire.',
    sections: [
      {
        heading: 'Email Support',
        body: [`Write to us at ${SUPPORT_EMAIL}. Please include your order ID (if any) so we can help you faster.`]
      },
      {
        heading: 'Track Your Order',
        body: ['Signed-in customers can view order status anytime from My Profile → Orders.']
      },
      {
        heading: 'Response Time',
        body: ['We aim to reply to every query within 1–2 business days.']
      }
    ]
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    intro: 'Your privacy matters to us. This policy explains what we collect and how we use it.',
    sections: [
      {
        heading: 'Information We Collect',
        body: [
          'Account details such as name, email address and phone number.',
          'Delivery addresses and order history provided at checkout.',
          'Basic usage data needed to keep the store working, such as your cart and wishlist.'
        ]
      },
      {
        heading: 'How We Use Your Information',
        body: [
          'To process and deliver your orders and send order updates.',
          'To manage your account and VIP Club membership.',
          'To respond to your support requests.'
        ]
      },
      {
        heading: 'Payments',
        body: ['Online payments are processed securely by Razorpay. We do not store your card or UPI credentials.']
      },
      {
        heading: 'Sharing',
        body: ['We share information only with service providers needed to fulfil your order (payment and delivery partners). We do not sell your personal data.']
      },
      {
        heading: 'Your Choices',
        body: [`To access, correct or delete your data, email ${SUPPORT_EMAIL}.`]
      }
    ]
  },
  'shipping-policy': {
    title: 'Shipping Policy',
    intro: 'We deliver across India. Here is how shipping works at Yuva Attire.',
    sections: [
      {
        heading: 'Shipping Charges',
        body: [
          'Orders of ₹999 and above ship free.',
          'Orders below ₹999 have a flat shipping fee of ₹99.',
          'VIP Club members enjoy free shipping on every order.'
        ]
      },
      {
        heading: 'Delivery',
        body: [
          'Orders are delivered to the address you provide at checkout. Please make sure the address, pincode and phone number are correct.',
          'You will receive order updates by email. You can also track orders from My Profile → Orders.'
        ]
      },
      {
        heading: 'Payment Options',
        body: ['We accept UPI and cards via Razorpay, and Cash on Delivery (COD).']
      },
      {
        heading: 'Delays',
        body: ['Delivery can occasionally be delayed by weather, festivals or courier issues. If your order seems late, contact us and we will help.']
      }
    ]
  },
  'terms-and-conditions': {
    title: 'Terms & Conditions',
    intro: 'By using Yuva Attire you agree to the terms below.',
    sections: [
      {
        heading: 'Use of the Store',
        body: ['You must provide accurate information when creating an account or placing an order, and keep your login details confidential.']
      },
      {
        heading: 'Products & Pricing',
        body: [
          'We try to display products, colours and prices accurately. Colours may vary slightly by screen.',
          'Prices and availability may change without notice. We may cancel an order if an item is out of stock or mispriced and will refund any payment made.'
        ]
      },
      {
        heading: 'Orders & Payment',
        body: ['An order is confirmed once payment is received (or the COD order is accepted). Coupons and VIP discounts are subject to their stated conditions.']
      },
      {
        heading: 'VIP Club',
        body: ['VIP membership is valid for the duration shown at purchase. Benefits and pricing may be updated for future memberships.']
      },
      {
        heading: 'Returns & Shipping',
        body: ['Our Shipping Policy and Return & Refund Policy form part of these terms.']
      },
      {
        heading: 'Contact',
        body: [`Questions about these terms? Email ${SUPPORT_EMAIL}.`]
      }
    ]
  },
  'return-refund-policy': {
    title: 'Return & Refund Policy',
    intro: 'Not the right fit? We offer easy 7-day returns and exchanges.',
    sections: [
      {
        heading: 'Return Window',
        body: ['You can request a return or exchange within 7 days of delivery.']
      },
      {
        heading: 'Eligibility',
        body: [
          'Items must be unused, unwashed and in original condition with tags attached.',
          'Items damaged by use or without original tags may not be accepted.'
        ]
      },
      {
        heading: 'How to Request',
        body: [`Email ${SUPPORT_EMAIL} with your order ID and the reason for return. We will guide you through the next steps.`]
      },
      {
        heading: 'Refunds',
        body: [
          'Once the returned item is received and checked, we will process your refund or exchange.',
          'Online payments are refunded to the original payment method. COD orders are refunded as arranged with our support team.'
        ]
      },
      {
        heading: 'Damaged or Wrong Items',
        body: ['If you receive a damaged or incorrect item, contact us right away and we will make it right.']
      }
    ]
  }
};

export default function PolicyPage({ slug }) {
  const policy = policies[slug];
  if (!policy) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <nav className="text-xs text-slate-400 mb-4">
        <Link to="/" className="hover:text-brand-pink transition">Home</Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-600 font-semibold">{policy.title}</span>
      </nav>

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">{policy.title}</h1>
        <p className="text-xs text-slate-400 mt-1">Last updated: {LAST_UPDATED}</p>
        <p className="text-sm text-slate-600 mt-4 leading-relaxed">{policy.intro}</p>

        <div className="mt-6 space-y-6">
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-sm font-bold text-slate-800 mb-2">{section.heading}</h2>
              {section.body.length > 1 ? (
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-600 leading-relaxed">
                  {section.body.map((line) => <li key={line}>{line}</li>)}
                </ul>
              ) : (
                <p className="text-sm text-slate-600 leading-relaxed">{section.body[0]}</p>
              )}
            </section>
          ))}
        </div>

        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="mt-8 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-pink via-brand-purple to-brand-blue text-white text-xs font-bold"
        >
          <Mail className="w-4 h-4" />
          <span>{SUPPORT_EMAIL}</span>
        </a>
      </div>
    </div>
  );
}
