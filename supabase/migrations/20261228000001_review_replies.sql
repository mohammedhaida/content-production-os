-- The team can answer what a client asked for. Kept next to the client's own words, so both sides see one conversation.
alter table content_reviews drop constraint content_reviews_decision_check;
alter table content_reviews add constraint content_reviews_decision_check check (decision in ('approved','changes_requested','reply'));
