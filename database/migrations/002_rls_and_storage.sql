-- AI Product Label Reader - Row Level Security (RLS) & Private Storage Policies
-- Run in Supabase SQL Editor after 001_initial_schema.sql

-- User-owned tables: enable RLS
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutrition_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE claim_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE comparison_items ENABLE ROW LEVEL SECURITY;

-- Reference knowledge base tables: read-only for clients
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredient_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredient_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

-- Scans ownership policies
CREATE POLICY scans_select_own ON scans
    FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY scans_insert_own ON scans
    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY scans_update_own ON scans
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY scans_delete_own ON scans
    FOR DELETE USING (auth.uid() = user_id);

-- Scan images ownership policies
CREATE POLICY scan_images_access_own ON scan_images
    FOR ALL USING (
        EXISTS (SELECT 1 FROM scans WHERE scans.id = scan_images.scan_id AND scans.user_id = auth.uid())
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM scans WHERE scans.id = scan_images.scan_id AND scans.user_id = auth.uid())
    );

-- Derived scan child tables
CREATE POLICY product_ingredients_access_own ON product_ingredients
    FOR ALL USING (
        scan_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM scans WHERE scans.id = product_ingredients.scan_id AND scans.user_id = auth.uid()
        )
    );

CREATE POLICY nutrition_facts_access_own ON nutrition_facts
    FOR ALL USING (
        scan_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM scans WHERE scans.id = nutrition_facts.scan_id AND scans.user_id = auth.uid()
        )
    );

CREATE POLICY product_claims_access_own ON product_claims
    FOR ALL USING (
        scan_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM scans WHERE scans.id = product_claims.scan_id AND scans.user_id = auth.uid()
        )
    );

CREATE POLICY claim_assessments_access_own ON claim_assessments
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM product_claims pc
            JOIN scans s ON s.id = pc.scan_id
            WHERE pc.id = claim_assessments.claim_id AND s.user_id = auth.uid()
        )
    );

-- User preferences
CREATE POLICY user_preferences_own ON user_preferences
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Comparisons
CREATE POLICY comparisons_own ON comparisons
    FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY comparison_items_own ON comparison_items
    FOR ALL USING (
        EXISTS (SELECT 1 FROM comparisons c WHERE c.id = comparison_items.comparison_id AND c.user_id = auth.uid())
    );

-- Public read for curated knowledge base (writes restricted to service_role)
CREATE POLICY ingredients_public_read ON ingredients FOR SELECT USING (true);
CREATE POLICY ingredient_aliases_public_read ON ingredient_aliases FOR SELECT USING (true);
CREATE POLICY evidence_sources_public_read ON evidence_sources FOR SELECT USING (true);
CREATE POLICY ingredient_sources_public_read ON ingredient_sources FOR SELECT USING (true);
CREATE POLICY products_public_read ON products FOR SELECT USING (true);

-- Private Supabase Storage bucket for uploaded label images
INSERT INTO storage.buckets (id, name, public)
VALUES ('label-images', 'label-images', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY label_images_select_own ON storage.objects
    FOR SELECT USING (
        bucket_id = 'label-images' AND (storage.foldername(name))[1] = auth.uid()::text
    );

CREATE POLICY label_images_insert_own ON storage.objects
    FOR INSERT WITH CHECK (
        bucket_id = 'label-images' AND (storage.foldername(name))[1] = auth.uid()::text
    );

CREATE POLICY label_images_delete_own ON storage.objects
    FOR DELETE USING (
        bucket_id = 'label-images' AND (storage.foldername(name))[1] = auth.uid()::text
    );
