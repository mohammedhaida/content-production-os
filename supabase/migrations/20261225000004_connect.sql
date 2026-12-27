-- One Stripe account can belong to one agency only, so Connect webhooks always find the right one.
create unique index one_agency_per_stripe_account on integrations ((public_info->>'account')) where provider = 'stripe' and public_info ? 'account';
