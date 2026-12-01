// scripts/seed-rag.js
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// This script is usually launched from api/, while the local .env lives at the
// repository root. Load it before importing ragService, which reads DB settings.
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

const { addDocuments } = await import('../services/ragService.js');

// ============================================================
// DONNÉES PUBLIQUES UNIQUEMENT
// ============================================================
const publicData = [
  // --- À PROPOS DE GLOBAL ACADEMY ---
  {
    pageContent: `Global Academy est une institution éducative basée à Douala, Cameroun, fondée en 2018. 
    L'établissement propose des formations professionnelles en informatique, génie logiciel, intelligence artificielle, 
    et logistique. Le campus principal est situé à Bonapriso, Douala, Cameroun.
    
    Global Academy a été créée pour répondre aux besoins croissants de formation aux métiers du numérique 
    et de la logistique en Afrique centrale. L'institution se distingue par son approche pratique et 
    son partenariat avec des entreprises locales et internationales.
    
    Global Academy est un établissement d'enseignement professionnel agréé par le MINEFOP (Ministère de l'Emploi 
    et de la Formation Professionnelle) du Cameroun. Cet agrément garantit la qualité et la reconnaissance 
    officielle des formations dispensées.
    
    L'un des objectifs majeurs de Global Academy est de préparer les apprenants au monde du travail, 
    principalement au travail à distance et hybride. L'institution forme des professionnels capables de 
    s'adapter aux nouvelles formes d'organisation du travail, en maîtrisant les outils numériques et 
    les méthodes de collaboration à distance.`,
    metadata: { category: "about" }
  },
  
  // --- ÉQUIPE DIRIGEANTE ---
  {
    pageContent: `L'équipe dirigeante de Global Academy:
    
    **Nsangou Mbombo Zounedou** - Promoteur
    - Honorary Consul of Bangladesh in Cameroon
    - Logistics and Trade Expert
    - Knight of the Order of Valour
      
    **Njigouh Abdoulaye Razak** - Co-Founder & Director
    - Computer Science Engineer specialized in Cloud & DevOps
    - AI Trainer - Safety & Alignment
    - Cloud & DevOps Engineer
    - IT Operations Lead - Global Logistics Ltd
    - Certifié: Anthropic Academy AI Fluency, AWS Cloud, DevOps`,
    metadata: { category: "team" }
  },

  // --- FORMATIONS PROPOSÉES ---
  {
    pageContent: `Les programmes et spécialités proposés par Global Academy:
    
    1. Développeur d'Application (AWS) - Frais: 250 000 CFA
    2. Développeur Web - Frais: 250 000 CFA
    3. Graphiste de production - Frais: 225 000 CFA
    4. Douane et Transit - Frais: 275 000 CFA
    5. Transport et logistique - Frais: 175 000 CFA
    6. Secrétariat de Direction - Frais: 165 000 CFA
    7. Secrétariat de Bureautique - Frais: 165 000 CFA
    8. Secrétariat Bilingue - Frais: 165 000 CFA
    
    Modalités de formation proposées:
    - **Présentiel** : Cours en personne sur le campus de Bonapriso, Douala
    - **À la demande (préenregistré)** : Accès aux cours préenregistrés, disponibles 24h/24 et 7j/7
    - **En ligne (Live)** : Cours en direct avec les formateurs, accessibles à distance
    
    Cette flexibilité permet à chaque apprenant de choisir le format qui correspond le mieux à son emploi 
    du temps et à ses objectifs professionnels.`,
    metadata: { category: "programs" }
  },

  // --- CALENDRIER ACADÉMIQUE ---
  {
    pageContent: `Calendrier académique et événements:
    
    - Rentrée académique: 16 novembre 2026
    - Staff Meeting: 8 juin 2024 à Bonapriso, Douala
    - Vacances de Noël: 20 décembre 2026 - 5 janvier 2027
    - Reprise des cours: 6 janvier 2027
    - Vacances de Pâques: 1-15 avril 2027
    - Fin de l'année académique: 30 juillet 2027`,
    metadata: { category: "calendar" }
  },

  // --- COORDONNÉES ---
  {
    pageContent: `Coordonnées de Global Academy:
    
    Adresse: 920 Avenue de l'indépendance, Bonapriso, Douala, Cameroun
    Boîte Postale: BP 3861
    Email: contact@globalacademy.cm
    Téléphone: (+237) 620 224 288
    Site web: www.globalacademy.cm
    
    Horaires d'ouverture:
    - Lundi - Vendredi: 8h00 - 17h00
    - Samedi: 8h00 - 13h00
    - Dimanche: Fermé`,
    metadata: { category: "contact" }
  },

  // --- À PROPOS DU PROMOTEUR ---
  {
    pageContent: `Nsangou Mbombo Zounedou est le Promoteur de Global Academy.
    
    Fonctions et distinctions:
    - Honorary Consul of Bangladesh in Cameroon
    - Logistics and Trade Expert
    - Knight of the Order of Valour / Chevalier de l'Ordre et de la Valeur
    
    Expertise:
    - Plus de 15 ans d'expérience dans le secteur de la logistique et du commerce international
    - Expert reconnu dans les relations commerciales entre le Cameroun et les pays d'Asie du Sud
    - Diplomate honoraire du Bangladesh au Cameroun
    
    Vision:
    Faire de Global Academy un centre d'excellence pour la formation aux métiers du numérique 
    et de la logistique en Afrique centrale.`,
    metadata: { category: "promoter" }
  },

  // --- À PROPOS DU CO-FONDATEUR ---
  {
    pageContent: `Njigouh Abdoulaye Razak est le Co-Founder & Director de Global Academy.
    
    Formation:
    - Bachelor of Science - Computer Science & Engineering (IUT, 2015-2019)
    - Full-Stack Developer - Microverse, 2020-2021
    
    Certifications:
    - Anthropic Academy: AI Fluency (Framework, Educators, Small Businesses, Builders)
    - Teaching AI Fluency, AI Capabilities and Limitations, Claude Platform 101
    - Udacity: Cloud | DevOps Engineer (Nanodegree)
    - Coursera: Shell Scripting for DevOps
    - AIX-T: Cloud Developer
    
    Expertise technique:
    - Cloud & DevOps: AWS (EC2, RDS, S3, Lambda, DynamoDB), Docker, CI/CD, Linux
    - Développement: JavaScript, React, Next.js, Node.js, TypeScript, MySQL
    - AI & Safety: RLHF, Alignment, Robustness Testing & Red-teaming, Fine-tuning
    - Langues: Français (Natif/Bilingue), Anglais (Professionnel, C1)`,
    metadata: { category: "cofounder" }
  },

  // --- DIPLÔMES ET CERTIFICATIONS ---
  {
    pageContent: `Diplômes et certifications délivrés par Global Academy:
    
    À la fin de leur formation, les apprenants de Global Academy peuvent obtenir les certifications suivantes:
    
    1. **DQP (Diplôme de Qualification Professionnelle)** : Examen national reconnu par l'État du Cameroun.
    
    2. **CQP (Certificat de Qualification Professionnelle)** : Examen supervisé par le MINEFOP (Ministère de l'Emploi et de la Formation Professionnelle).
    
    3. **Certificats internes** : Délivrés par Global Academy, attestant des compétences acquises durant la formation.
    
    4. **Certificats internationaux** : Délivrés par nos institutions partenaires, accompagnés de certifications internationales reconnues dans le monde professionnel.
    
    Ces certifications permettent aux apprenants de valoriser leurs compétences et d'augmenter leur employabilité sur le marché du travail national et international.`,
    metadata: { category: "certifications" }
  },

  // --- PARTENAIRES ---
  {
    pageContent: `Partenaires de Global Academy:
    
    Partenaires académiques:
    - Islamic University of Technology (IUT) - Bangladesh
    - Microverse - Platforme d'éducation mondiale
    
    Partenaires entreprises:
    - Global Logistics LTD
    - BOLO89
    - FreelanceConnect
    
    Reconnaissances:
    - Partenaire officiel d'Anthropic pour la formation en IA
    - Établissement agréé par le MINEFOP (Ministère de l'Emploi et de la Formation Professionnelle)
    
    Objectif de préparation professionnelle:
    Global Academy, en partenariat avec FreelanceConnect, prépare activement ses apprenants au télétravail 
    et au freelance. Les apprenants sont formés aux compétences nécessaires pour travailler à distance, 
    gérer des projets en ligne, et développer une activité professionnelle indépendante. 
    Cette préparation inclut la maîtrise des outils de collaboration à distance, la gestion du temps, 
    la recherche de missions et la relation client en ligne.`,
    metadata: { category: "partnerships" }
  }
];

// ============================================================
// FONCTION DE SEED
// ============================================================

async function seedDatabase() {
  console.log('🌱 Seeding Global Academy database with PUBLIC data...\n');
  
  try {
    console.log('📄 Inserting public data...');
    await addDocuments(publicData);
    console.log(`✅ ${publicData.length} public documents inserted\n`);
    
    console.log(`📊 Total: ${publicData.length} documents inserted`);
    console.log('✅ Seed completed successfully!');
    
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  }
}

seedDatabase();
