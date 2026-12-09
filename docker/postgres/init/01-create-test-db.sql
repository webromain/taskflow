-- Exécuté une seule fois, à la création du volume PostgreSQL.
-- Base séparée pour les tests automatisés : les données de test ne touchent jamais la base de dev.
CREATE DATABASE taskflow_test;
