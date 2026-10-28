-- Optional profile information; existing accounts and in-flight flows remain valid.
ALTER TABLE app_user ADD COLUMN avatar_url text;
ALTER TABLE oauth_flow ADD COLUMN profile_name text;
ALTER TABLE oauth_flow ADD COLUMN avatar_url text;
ALTER TABLE oauth_flow ADD COLUMN profile_url text;
