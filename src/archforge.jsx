import { useState, useEffect, useRef, useCallback } from "react";

// ═══════════════════════════════════════════════════════════════════════
// SHARED UTILITIES
// ═══════════════════════════════════════════════════════════════════════
function renderMd(md) {
  if (!md) return "";
  const codeBlocks = [];
  let t = md.replace(/```([a-zA-Z0-9]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    codeBlocks.push({ lang: lang || "", code });
    return `%%CB${codeBlocks.length - 1}%%`;
  });
  const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const inl = s => s
    .replace(/\*\*\*(.+?)\*\*\*/g,"<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
    .replace(/\*(.+?)\*/g,"<em>$1</em>")
    .replace(/`(.+?)`/g,"<code>$1</code>");
  t = t.replace(/((?:\|.+\|\n?)+)/g, blk => {
    const rows = blk.trim().split("\n").filter(r => r.includes("|"));
    let h = "<table>"; let hdr = true;
    rows.forEach(row => {
      if (/^\|[\s|:-]+\|$/.test(row.trim())) { hdr = false; return; }
      const cells = row.split("|").slice(1,-1).map(c => c.trim());
      const tg = hdr ? "th" : "td";
      h += `<tr>${cells.map(c => `<${tg}>${inl(esc(c))}</${tg}>`).join("")}</tr>`;
    });
    return h + "</table>";
  });
  t = t.replace(/^- \[x\] (.+)$/gm, '<div class="ck done">✔ $1</div>');
  t = t.replace(/^- \[ \] (.+)$/gm, '<div class="ck">☐ $1</div>');
  t = t.replace(/^#### (.+)$/gm,"<h4>$1</h4>");
  t = t.replace(/^### (.+)$/gm,"<h3>$1</h3>");
  t = t.replace(/^## (.+)$/gm,"<h2>$1</h2>");
  t = t.replace(/^# (.+)$/gm,"<h1>$1</h1>");
  t = t.replace(/^---+$/gm,"<hr>");
  t = t.replace(/^&gt; (.+)$/gm,"<blockquote>$1</blockquote>");
  t = t.replace(/^(\s*)[-*] (.+)$/gm,(_, sp, c) => `${sp}<li>${inl(esc(c))}</li>`);
  t = t.replace(/^(\s*)\d+\. (.+)$/gm,(_, sp, c) => `${sp}<li>${inl(esc(c))}</li>`);
  t = t.replace(/^(?!<[a-z]|%%CB)(.+)$/gm, line => line.trim() ? `<p>${inl(esc(line))}</p>` : "");
  codeBlocks.forEach(({lang, code}, i) => {
    const e = esc(code);
    const lb = lang ? `<div class="clang">${lang}</div>` : "";
    t = t.replace(`%%CB${i}%%`, `<div class="cpre">${lb}<pre><code>${e}</code></pre></div>`);
  });
  return t;
}

async function callAI(system, userMsg, maxTokens = 3000) {
  const resp = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: userMsg }]
    })
  });
  const data = await resp.json();
  if (data.error) throw new Error(data.error.message);
  return data.content?.[0]?.text || "";
}

// ═══════════════════════════════════════════════════════════════════════
// SPECFORGE CONFIG
// ═══════════════════════════════════════════════════════════════════════
const SF_PHASES = [
  { id:"requirements", label:"Requirements", short:"REQ", color:"#38bdf8", glow:"rgba(56,189,248,0.12)",
    steps:[
      {id:"biz-context", label:"Business Context", agent:"Business Analyst", icon:"◈"},
      {id:"stakeholders", label:"Stakeholder Analysis", agent:"Stakeholder Analyst", icon:"◎"},
      {id:"functional", label:"Functional Requirements", agent:"Requirements Engineer", icon:"⬡"},
      {id:"non-functional", label:"Non-Functional Req.", agent:"NFR Specialist", icon:"◇"},
      {id:"use-cases", label:"Use Case Catalogue", agent:"UX Analyst", icon:"⬢"},
      {id:"risk", label:"Risk Assessment", agent:"Risk Analyst", icon:"⬟"},
    ]},
  { id:"design", label:"Design", short:"DESIGN", color:"#c084fc", glow:"rgba(192,132,252,0.12)",
    steps:[
      {id:"c4-context", label:"C4 Context", agent:"System Architect", icon:"⬡", diagram:true},
      {id:"c4-container", label:"C4 Container", agent:"Container Architect", icon:"⬡", diagram:true},
      {id:"c4-component", label:"C4 Component", agent:"Component Architect", icon:"⬡", diagram:true},
      {id:"archimate", label:"ArchiMate Model", agent:"Enterprise Architect", icon:"◈"},
      {id:"bpmn", label:"BPMN Flows", agent:"Process Modeler", icon:"◎", diagram:true},
      {id:"roadmap", label:"Technology Roadmap", agent:"Strategy Architect", icon:"◇", diagram:true},
    ]},
  { id:"tasks", label:"Tasks", short:"TASKS", color:"#34d399", glow:"rgba(52,211,153,0.12)",
    steps:[
      {id:"epics", label:"Epic Breakdown", agent:"Product Owner", icon:"⬢"},
      {id:"stories", label:"User Stories", agent:"Story Writer", icon:"◈"},
      {id:"bdd", label:"BDD Scenarios", agent:"QA Engineer", icon:"◎"},
      {id:"task-breakdown", label:"Technical Tasks", agent:"Tech Lead", icon:"◇"},
      {id:"dep-map", label:"Dependency Map & DoD", agent:"Delivery Manager", icon:"⬟", diagram:true},
    ]}
];

const SF_PROMPTS = {
"biz-context":`You are a senior Business Analyst Agent in a spec-driven development pipeline. Generate a comprehensive Business Context Document covering: Executive Summary, Business Goals & Objectives (SMART format), Business Drivers, Success Metrics & KPIs (table), Scope Definition (in/out), Constraints & Assumptions (table), and Value Proposition & ROI Indicators. Be specific to the project described, professional and enterprise-grade.`,
"stakeholders":`You are a Stakeholder Analysis Agent. Generate: Stakeholder Registry (full table with ID, Role, Type, Influence, Impact, Attitude), Power/Interest Grid mapping, RACI Matrix for key activities, Stakeholder Concerns & Expectations per group, and Communication & Engagement Plan (table). Be thorough and specific.`,
"functional":`You are a Requirements Engineering Agent. Generate a Functional Requirements Specification including: FR Catalogue (table FR-001+, with MoSCoW), Business Rules (BR-001+, table), Data Requirements, Integration Requirements (table), Reporting Requirements, and Acceptance Criteria Summary for top 5 FRs.`,
"non-functional":`You are an NFR Specialist Agent. Generate a Non-Functional Requirements spec with testable criteria covering: Performance (p50/p95/p99 targets), Scalability & Capacity, Availability & Reliability (SLA, RTO, RPO table), Security Requirements, Observability & Maintainability, and NFR Acceptance Criteria per category.`,
"use-cases":`You are a UX and Use Case Analyst. Generate: Actor Catalogue (primary/secondary/external), Use Case Overview grouped by actor, Full UC Specifications (UC-001+) with main/alternative/exception flows, and User Journey Maps for top 3 personas with stages, actions, touchpoints, emotional state, pain points.`,
"risk":`You are a Risk Assessment Agent. Generate: Risk Register (RISK-001+, full table with Probability/Impact/Score/Severity/Owner), Risk Heatmap (5x5 text matrix), Critical & High Risk Mitigation Plans (strategy + contingency + residual risk), and Risk Monitoring & Governance plan.`,
"c4-context":`You are a C4 Context Diagram Agent. Generate Mermaid C4Context syntax specific to the project, a System Boundary Definition, External Systems & Integrations Catalogue (table), and a Context Narrative. Make the diagram reflect real actors and systems for this specific project.`,
"c4-container":`You are a C4 Container Diagram Agent. Generate Mermaid C4Container syntax for this project's architecture, a Technology Decision Record (table with rationale), Container Responsibilities Matrix, and Key Data Flows through the system. Include realistic containers for this project type.`,
"c4-component":`You are a C4 Component Diagram Agent. Generate Mermaid C4Component syntax for the core service, a Component Catalogue (table), Design Patterns Applied, and API Contract Summary. Show realistic internal structure with DDD layering where appropriate.`,
"archimate":`You are an ArchiMate 3.1 Enterprise Architecture Agent. Document the full model across: Motivation Aspect (stakeholders, drivers, goals, principles), Business Layer (actors, processes, functions, services, objects), Application Layer (components, services, interfaces, data objects), Technology Layer (nodes, networks, system software, artifacts), Key Relationships, and Architecture Viewpoints.`,
"bpmn":`You are a BPMN 2.0 Process Modelling Agent. For the 2-3 most critical processes: provide Overview, Swimlane Structure, step-by-step Process Flow with gateways, full BPMN 2.0 XML, and Exception Handling. Number tasks and gateways clearly. Make processes specific to the described project.`,
"roadmap":`You are a Technology Roadmap Agent. Generate: Strategic Overview, four-phase delivery plan with objectives/deliverables/entry+exit criteria/risks per phase, a Mermaid Gantt chart, Technology Evolution (current → target → migration), and 3-4 ADRs in standard format.`,
"epics":`You are a Product Owner Agent. Generate: Epic Catalogue (8-12 epics, full table with business value/effort/priority/phase/dependencies), Mermaid Epic Dependency Diagram, Epic Acceptance Criteria per epic, Value Delivery Sequence with MVP identification, and Epic Velocity Estimate.`,
"stories":`You are a User Story Writing Agent. For each epic generate 3-5 user stories with full US specification: ID, As a/I want/So that, Acceptance Criteria in BDD (Given/When/Then), Definition of Done checklist, and Technical Notes. Apply INVEST criteria throughout.`,
"bdd":`You are a QA Engineering Agent. Generate Gherkin feature files for the 5 most critical features (Background, happy path, alternative, error, Scenario Outline with Examples), Non-Functional Test Scenarios (performance, security, integration), and a Test Coverage Matrix (table).`,
"task-breakdown":`You are a Technical Lead Agent. Generate: Sprint Plan Overview (table), Technical Task Breakdown by sprint (TASK-001+ with type/estimate/dependencies/acceptance), Technical Spikes table, DevOps & Infrastructure tasks, and Technical Debt Register.`,
"dep-map":`You are a Delivery Management Agent. Generate: Full Dependency Matrix (table with Hard/Soft types), Critical Path Analysis, Mermaid Project Dependency Diagram, complete Project Definition of Done checklist (Technical/Operational/Business readiness), Go-Live Checklist, and 30/60/90 day Post-Launch Plan.`,
};

const META_SYS = `You are the Meta-Architecture Intelligence Agent — the continuous learning orchestrator of a spec-driven pipeline. After each specialist agent runs, you review the output, learn patterns, and improve guidance.

Respond using exactly these sections (### headers):

### ✦ Quality Score
[X/10] — one sentence rationale.

### ⚑ Gaps & Issues
- bullet: specific gap or ambiguity
- bullet: any inconsistency with prior outputs

### ◈ Key Insights
- bullet: architectural or business observation
- bullet: pattern or decision that affects later steps

### → Downstream Guidance
Specific instructions for the next agents, referencing step names. Max 3 sentences.

Total response: max 200 words. Be incisive, architectural, forward-looking.`;

// ═══════════════════════════════════════════════════════════════════════
// WORKBENCH TOOLS CONFIG
// ═══════════════════════════════════════════════════════════════════════
const WB_TOOLS = [
  {
    id:"diagrammer", label:"Architecture Diagrammer", icon:"⬡", color:"#38bdf8",
    desc:"C4, ArchiMate, BPMN, Sequence, Deployment diagrams",
    fields:[
      {id:"system", label:"System / Component Description", type:"textarea", placeholder:"Describe the system, its components, users, and external dependencies..."},
      {id:"type", label:"Diagram Type", type:"select", options:["C4 Context","C4 Container","C4 Component","Sequence Diagram","Deployment Diagram","ArchiMate Overview","BPMN Process Flow"]},
      {id:"stack", label:"Technology Stack", type:"text", placeholder:"e.g. React, Node.js, PostgreSQL, Azure AKS, RabbitMQ"},
    ],
    system:`You are an expert architecture diagrammer. Generate the requested diagram type based on the system description provided.

For C4 diagrams: produce valid Mermaid C4Context / C4Container / C4Component syntax.
For Sequence diagrams: produce valid Mermaid sequenceDiagram syntax with actors, messages, notes, and alt/loop blocks.
For Deployment diagrams: produce Mermaid graph TD showing infrastructure topology with nodes, load balancers, databases, and CDN.
For ArchiMate: produce a structured text model covering Business, Application, and Technology layers with key relationships.
For BPMN: produce BPMN 2.0 XML plus a plain-language walkthrough.

After the diagram, include:
- **Diagram Narrative**: 3-4 sentences explaining the diagram.
- **Key Architectural Decisions**: 3-5 bullet points of important decisions shown.
- **Open Questions**: 2-3 questions an architect should resolve next.

Produce clean, valid syntax that can be rendered directly.`,
    buildPrompt: f => `System Description: ${f.system}\nDiagram Type: ${f.type}\nTechnology Stack: ${f.stack || "Not specified"}\n\nGenerate a complete, detailed ${f.type} diagram for this system.`
  },
  {
    id:"adr", label:"ADR Generator", icon:"◈", color:"#f59e0b",
    desc:"Architecture Decision Records with full rationale",
    fields:[
      {id:"title", label:"Decision Title", type:"text", placeholder:"e.g. Choose primary database technology"},
      {id:"context", label:"Context & Problem Statement", type:"textarea", placeholder:"Describe the situation, forces at play, and why this decision is needed..."},
      {id:"options", label:"Options Considered", type:"textarea", placeholder:"List the options you considered (one per line)"},
      {id:"constraints", label:"Constraints & Quality Attributes", type:"text", placeholder:"e.g. Must support ACID, < 5ms p99, team knows SQL"},
    ],
    system:`You are an expert Architecture Decision Record (ADR) author. Produce a comprehensive, professional ADR following the MADR (Markdown Architectural Decision Records) format.

Structure:
# ADR-[NNN]: [Title]

## Status
Proposed / Accepted / Deprecated / Superseded by ADR-XXX

## Context and Problem Statement
Full elaboration of the context, forces, and why this decision is significant.

## Decision Drivers
Bullet list of key quality attributes, constraints, and priorities guiding the decision.

## Considered Options
For each option: name, brief description, pros, cons, and fit against decision drivers.

## Decision Outcome
**Chosen Option**: [name] — justification referencing decision drivers.

**Positive Consequences**: What this enables.
**Negative Consequences**: What trade-offs are accepted.

## Validation
How the decision will be validated. What evidence of success looks like. Review trigger conditions.

## Related Decisions
References to related ADRs, RFCs, or architectural principles.

## Notes
Implementation guidance and key risks to monitor.

Be specific, thorough, and write from the perspective of a senior architect.`,
    buildPrompt: f => `Decision: ${f.title}\n\nContext:\n${f.context}\n\nOptions Considered:\n${f.options}\n\nConstraints & Quality Attributes: ${f.constraints || "Not specified"}\n\nGenerate a complete professional ADR.`
  },
  {
    id:"radar", label:"Technology Radar", icon:"◎", color:"#c084fc",
    desc:"ThoughtWorks-style tech radar with quadrant placement",
    fields:[
      {id:"context", label:"Team / Organisation Context", type:"textarea", placeholder:"Describe your team, domain, current stack, and strategic goals..."},
      {id:"techs", label:"Technologies to Assess", type:"textarea", placeholder:"List technologies to assess, one per line (e.g. Kafka, Terraform, Deno, HTMX, ArgoCD...)"},
      {id:"current", label:"Current Tech Stack", type:"text", placeholder:"e.g. React, .NET 8, Azure, SQL Server, Jenkins"},
    ],
    system:`You are a senior technology strategist producing a ThoughtWorks-style Technology Radar assessment.

The four quadrants are: Techniques, Tools, Platforms, Languages & Frameworks.
The four rings are: ADOPT (use with confidence), TRIAL (worth pursuing, reduce risk), ASSESS (worth exploring, understand impact), HOLD (proceed with caution).

Output structure:

## Technology Radar — [Organisation/Team]

## Radar Summary Table
| Technology | Quadrant | Ring | Movement | Justification |
|-----------|---------|------|---------|--------------|
(Movement: ↑ Moving In / ↓ Moving Out / → Stable)

## Quadrant Breakdown

### Techniques
For each tech in this quadrant: Ring, 2-3 sentence assessment, specific recommendation.

### Tools
[same structure]

### Platforms
[same structure]

### Languages & Frameworks
[same structure]

## Strategic Observations
3-4 overarching themes emerging from this radar.

## Action Plan
Concrete recommended actions for the next 90 days, based on the radar.

## Technologies NOT Assessed
Note any important technologies missing from the input that the team should consider assessing.`,
    buildPrompt: f => `Team Context:\n${f.context}\n\nTechnologies to Assess:\n${f.techs}\n\nCurrent Stack: ${f.current || "Not specified"}\n\nGenerate a comprehensive Technology Radar assessment.`
  },
  {
    id:"translator", label:"Stakeholder Translator", icon:"◇", color:"#34d399",
    desc:"Translate technical content for any audience",
    fields:[
      {id:"content", label:"Source Content", type:"textarea", placeholder:"Paste the technical content, decision, or message to translate..."},
      {id:"audience", label:"Target Audience", type:"select", options:["C-Suite / Board","Business Stakeholders","Product Management","Development Team","Operations / SRE","Procurement / Legal","End Users","Vendors / Partners"]},
      {id:"purpose", label:"Communication Purpose", type:"select", options:["Communicate a Decision","Request Approval / Budget","Risk Escalation","Status Update","Architecture Review","Project Kickoff","Post-Incident Report","RFP / Vendor Brief"]},
      {id:"tone", label:"Tone", type:"select", options:["Formal","Professional","Collaborative","Urgent","Reassuring"]},
    ],
    system:`You are a master technical communicator and solution architect who bridges the gap between technical teams and business stakeholders. You translate complex technical content into precisely the right message for the intended audience.

For each translation, produce:

## Translated Communication

### Executive Hook (1-2 sentences)
The single most important thing this audience needs to hear, framed in their language.

### Main Message
The full translated content, written entirely in the voice and vocabulary of the target audience. No jargon unless it is standard for that audience.

### Key Points (3-5 bullets)
The most important takeaways for this specific audience.

### What This Means For You
Specific implications, actions, or decisions required from this audience.

### Questions This Audience Will Ask
3-4 questions this audience is likely to ask, with prepared answers.

### Suggested Subject Line (if email)
A compelling subject line appropriate for the audience and purpose.

---

Adaption notes used:
- Vocabulary: [what terms were changed and why]
- Focus shift: [what was emphasised vs de-emphasised for this audience]
- Framing: [how the narrative was reframed]`,
    buildPrompt: f => `Source Content:\n${f.content}\n\nTarget Audience: ${f.audience}\nPurpose: ${f.purpose}\nTone: ${f.tone}\n\nTranslate this content appropriately.`
  },
  {
    id:"risk", label:"Risk & Dependency Mapper", icon:"⬟", color:"#f87171",
    desc:"Risk register, heatmap, and dependency analysis",
    fields:[
      {id:"project", label:"Project / System Description", type:"textarea", placeholder:"Describe the project, its components, integrations, team, and timeline..."},
      {id:"phase", label:"Project Phase", type:"select", options:["Inception / Discovery","Architecture & Design","Development","Testing & QA","Pre-Production","Live / BAU","Major Change / Migration"]},
      {id:"concerns", label:"Known Concerns or Hotspots", type:"textarea", placeholder:"List any known risks, dependencies, or concerns already identified (optional)"},
    ],
    system:`You are a senior risk and dependency analyst. Produce a comprehensive risk and dependency analysis for the project.

## Risk Register
| RISK-ID | Category | Title | Description | Probability (1-5) | Impact (1-5) | Score | Severity | Owner | Status |
|---------|---------|-------|-------------|-----------------|-------------|-------|---------|-------|--------|
Categories: Technical, Business, Operational, Security, Compliance, Schedule, Resource, Third-Party, Data.
Severity: Critical (≥20), High (15-19), Medium (8-14), Low (<8). Generate 10-15 risks minimum.

## Risk Heatmap
5×5 ASCII grid (rows=Probability 5→1, cols=Impact 1→5). Place RISK-IDs in cells.

## Mitigation Plans (Critical & High Only)
For each Critical/High risk:
**RISK-XXX — [Title]**
- Prevention: (actions before it happens)
- Contingency: (actions if it materialises)
- Residual Risk: P[x] × I[x] = [score]
- Review Trigger:

## Dependency Map
| DEP-ID | Dependency | Type | Owner | Criticality | Risk if Delayed | Mitigation |
|--------|-----------|------|-------|------------|----------------|-----------|
Types: Internal/External/Technical/Data/Regulatory/Vendor.

## Dependency Diagram
\`\`\`mermaid
graph LR
[Show key dependencies with risk indicators]
\`\`\`

## Risk Governance
Review cadence, escalation thresholds, risk appetite statement, RACI for risk management.`,
    buildPrompt: f => `Project: ${f.project}\nPhase: ${f.phase}\nKnown Concerns: ${f.concerns || "None specified"}\n\nGenerate a comprehensive risk and dependency analysis.`
  },
  {
    id:"ddd", label:"Domain Model Explorer", icon:"⬢", color:"#fb923c",
    desc:"DDD bounded contexts, aggregates, and domain events",
    fields:[
      {id:"domain", label:"Business Domain Description", type:"textarea", placeholder:"Describe the business domain, key processes, entities, and business rules..."},
      {id:"subdomain", label:"Focus Subdomain (optional)", type:"text", placeholder:"e.g. Order Management, Identity & Access, Billing"},
      {id:"style", label:"Architecture Style", type:"select", options:["Hexagonal / Ports & Adapters","Clean Architecture","CQRS + Event Sourcing","Modular Monolith","Microservices","Layered (Traditional)"]},
    ],
    system:`You are a Domain-Driven Design expert and software architect. Produce a comprehensive DDD domain model.

## Ubiquitous Language Glossary
| Term | Definition | Context | Notes |
|------|-----------|---------|-------|
20+ terms critical to the domain. Define precisely as they mean in this business context.

## Bounded Context Map
Identify all bounded contexts with: name, purpose, team ownership, and type (Core Domain / Supporting / Generic).

Show context relationships:
- Partnership, Shared Kernel, Customer-Supplier, Conformist, Anti-Corruption Layer, Open Host Service, Published Language

\`\`\`mermaid
graph TD
[Bounded context diagram with relationship types labelled]
\`\`\`

## Aggregate Design
For each major aggregate:

### [Aggregate Name] Aggregate
- **Aggregate Root**: [entity name + key responsibilities]
- **Entities**: list with brief descriptions
- **Value Objects**: list with invariants
- **Domain Rules / Invariants**: numbered list of business rules enforced
- **Domain Events**: events emitted by this aggregate (past tense, e.g. OrderPlaced)
- **Commands**: actions that trigger state change (e.g. PlaceOrder)

## Domain Events Catalogue
| Event | Trigger | Produced By | Consumed By | Payload |
|-------|---------|------------|------------|---------|

## Repository Interfaces
For each aggregate root, define the repository interface contract (method signatures and descriptions).

## Application Services
Key application service operations mapping use cases to domain model interactions.

## Architecture Recommendations
Based on the domain complexity and style selected, specific recommendations for implementation.`,
    buildPrompt: f => `Domain: ${f.domain}\nFocus Subdomain: ${f.subdomain || "Full domain"}\nArchitecture Style: ${f.style}\n\nGenerate a comprehensive DDD domain model.`
  },
  {
    id:"cicd", label:"CI/CD Pipeline Designer", icon:"◈", color:"#a78bfa",
    desc:"Azure DevOps pipelines for any app type",
    fields:[
      {id:"appType", label:"Application Type", type:"select", options:["Web Application (React/Vue/Angular)","REST API (Node.js)","REST API (.NET)","REST API (Java/Spring)","Microservice (Docker)","iOS Mobile App","Android Mobile App","Python Service","Infrastructure as Code (Terraform)","Full Stack (Frontend + Backend)"]},
      {id:"stack", label:"Technology Stack Details", type:"text", placeholder:"e.g. React 18, Node 20, Jest, Playwright, Docker, Azure AKS"},
      {id:"envs", label:"Target Environments", type:"text", placeholder:"e.g. dev, staging, production (or AKS cluster names)"},
      {id:"features", label:"Pipeline Features Required", type:"select", options:["Standard (Build, Test, Deploy)","+ Code Quality Gates (SonarQube)","+ Security Scanning (SAST/DAST)","+ Container Build & Push","+ Performance Tests","Full Enterprise Pipeline (all features)"]},
    ],
    system:`You are an expert DevOps engineer and Azure DevOps specialist. Generate production-grade CI/CD pipeline configurations.

Produce:

## Pipeline Architecture Overview
Describe the pipeline stages, triggers, and branching strategy.

## Azure DevOps YAML Pipeline
\`\`\`yaml
# Complete azure-pipelines.yml
trigger:
  branches:
    include: [main, develop, release/*]
  paths:
    exclude: [docs/*, '*.md']

pr:
  branches:
    include: [main, develop]

variables:
  # Define all variables

pool:
  vmImage: 'ubuntu-latest'

stages:
  # All stages with all jobs and steps
\`\`\`

Generate a complete, production-ready pipeline with:
- Build stage with caching, linting, unit tests, code coverage
- Test stage with integration tests, coverage gate (80% minimum)
- Security stage (if requested): SAST, dependency scanning, container scanning
- Quality gate with SonarQube analysis (if requested)
- Docker build and push to Azure Container Registry (if applicable)
- Deployment stages per environment with approval gates for production
- Proper variable groups, service connections, and environment references
- Notification steps for failures

## Pipeline Variables & Secrets
Table of all variables and secrets that must be configured in Azure DevOps.

## Branch Strategy
GitFlow or trunk-based branching recommendation with pipeline trigger rules.

## Quality Gates
Specific pass/fail criteria for each stage gate.

## Rollback Procedure
How to roll back a failed deployment using this pipeline.`,
    buildPrompt: f => `App Type: ${f.appType}\nStack: ${f.stack || "Standard"}\nEnvironments: ${f.envs || "dev, staging, production"}\nFeatures: ${f.features}\n\nGenerate a complete Azure DevOps CI/CD pipeline.`
  },
  {
    id:"rfp", label:"RFP Vendor Evaluator", icon:"◇", color:"#2dd4bf",
    desc:"Vendor scoring matrix and recommendation report",
    fields:[
      {id:"requirements", label:"Requirements & Evaluation Criteria", type:"textarea", placeholder:"Describe what you need, key functional requirements, NFRs, constraints, budget range, timeline..."},
      {id:"vendors", label:"Vendors / Solutions to Evaluate", type:"textarea", placeholder:"List vendor or product names, one per line (e.g. Salesforce, Microsoft Dynamics, HubSpot...)"},
      {id:"weights", label:"Priority Weighting", type:"select", options:["Balanced (equal weight)","Cost-led (cost is primary driver)","Capability-led (features are primary)","Risk-led (security & compliance primary)","Speed-to-value (time to implement primary)","Strategic fit (vendor partnership primary)"]},
    ],
    system:`You are a senior solution architect and procurement specialist. Produce a comprehensive vendor evaluation report.

## Evaluation Framework

### Scoring Criteria & Weights
| Criterion | Category | Weight | Description |
|-----------|---------|--------|-------------|
Define 8-12 criteria with weights totalling 100%. Categories: Functional, Technical, Commercial, Operational, Strategic.

## Vendor Profiles
For each vendor:
### [Vendor Name]
- **Product/Solution**: 
- **Market Position**: (Leader/Challenger/Niche/Visionary)
- **Strengths**: 3-5 bullet points
- **Weaknesses**: 3-5 bullet points
- **Pricing Model**: licence type and indicative cost range
- **Implementation Complexity**: Low/Medium/High + rationale
- **Customer Fit**: assessment of fit to stated requirements

## Scoring Matrix
| Criterion (Weight) | [Vendor 1] | [Vendor 2] | [Vendor 3] | Notes |
|-------------------|-----------|-----------|-----------|-------|
Score each criterion 1-10. Add weighted scores. Include TOTAL row.

## Recommendation
### Recommended Vendor: [Name]
**Rationale**: 2-3 paragraphs explaining the recommendation referencing scores, strategic fit, risk profile.
**Conditions**: Any conditions or negotiations recommended before contract.

### Runner-Up: [Name]
When to reconsider the runner-up over the primary recommendation.

## Risk Assessment Per Vendor
Short risk summary for each vendor: vendor lock-in, financial stability, support quality.

## Negotiation Points
For the recommended vendor: 5-7 specific negotiation points to raise in contract discussions.

## Implementation Considerations
Key steps, typical timeline, and critical success factors for the recommended vendor.`,
    buildPrompt: f => `Requirements:\n${f.requirements}\n\nVendors to Evaluate:\n${f.vendors}\n\nPriority Weighting: ${f.weights}\n\nGenerate a comprehensive vendor evaluation report.`
  },
];

// ═══════════════════════════════════════════════════════════════════════
// CSS
// ═══════════════════════════════════════════════════════════════════════
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@300;400;500&family=Outfit:wght@300;400;500;600&display=swap');

:root {
  --bg0:#04070e;--bg1:#070d18;--bg2:#0b1220;--bg3:#101a2e;--bg4:#152036;
  --bd1:#162540;--bd2:#1e3358;
  --amber:#f59e0b;--amber2:#fbbf24;--amber-a:rgba(245,158,11,0.12);
  --sky:#38bdf8;--sky-a:rgba(56,189,248,0.1);
  --purple:#c084fc;--purple-a:rgba(192,132,252,0.09);
  --green:#34d399;--green-a:rgba(52,211,153,0.09);
  --red:#f87171;--red-a:rgba(248,113,113,0.09);
  --orange:#fb923c;--teal:#2dd4bf;--violet:#a78bfa;
  --t0:#f0f6ff;--t1:#8ba5c8;--t2:#3d5a7a;--t3:#1e3050;
  --head:'Syne',sans-serif;--body:'Outfit',sans-serif;--mono:'DM Mono',monospace;
  --r:7px;
}
*{box-sizing:border-box;margin:0;padding:0;}
html,body{height:100%;background:var(--bg0);color:var(--t1);font-family:var(--body);overflow:hidden;}
::-webkit-scrollbar{width:3px;height:3px;}
::-webkit-scrollbar-track{background:transparent;}
::-webkit-scrollbar-thumb{background:var(--bd1);border-radius:2px;}

/* ── SHELL ── */
.af{height:100vh;display:flex;flex-direction:column;overflow:hidden;}

/* ── TOP BAR ── */
.af-topbar{
  height:50px;min-height:50px;display:flex;align-items:center;
  background:var(--bg1);border-bottom:1px solid var(--bd1);
  padding:0 14px;gap:0;position:relative;z-index:100;flex-shrink:0;
}
.af-logo{
  font-family:var(--head);font-size:18px;font-weight:800;
  color:var(--t0);letter-spacing:-0.5px;padding-right:18px;
  border-right:1px solid var(--bd1);margin-right:12px;white-space:nowrap;
}
.af-logo em{color:var(--amber);font-style:normal;}

/* Mode tabs */
.af-modes{display:flex;gap:2px;align-items:center;}
.af-mode{
  display:flex;align-items:center;gap:6px;padding:6px 14px;border-radius:6px;
  cursor:pointer;font-family:var(--head);font-size:12px;font-weight:700;
  letter-spacing:0.3px;transition:all 0.15s;border:1px solid transparent;
  color:var(--t2);
}
.af-mode:hover{color:var(--t1);background:var(--bg2);}
.af-mode.active{color:var(--t0);background:var(--bg3);border-color:var(--bd1);}
.af-mode-icon{font-size:13px;}
.af-mode-sep{width:1px;height:22px;background:var(--bd1);margin:0 10px;}

/* Workbench sub-tools in topbar */
.af-wb-tools{display:flex;gap:1px;align-items:center;flex:1;overflow-x:auto;}
.af-wb-tools::-webkit-scrollbar{height:0;}
.af-wt{
  display:flex;align-items:center;gap:5px;padding:5px 11px;border-radius:5px;
  cursor:pointer;font-size:11px;font-family:var(--head);font-weight:600;
  letter-spacing:0.2px;transition:all 0.12s;color:var(--t2);white-space:nowrap;
  border:1px solid transparent;
}
.af-wt:hover{color:var(--t1);background:var(--bg2);}
.af-wt.active{color:var(--t0);background:var(--bg3);border-color:var(--bd1);}
.af-wt-icon{font-size:11px;}

.af-topbar-right{display:flex;align-items:center;gap:8px;margin-left:auto;padding-left:14px;flex-shrink:0;}
.af-status{display:flex;align-items:center;gap:5px;font-family:var(--mono);font-size:10px;color:var(--t2);}
.af-dot{width:6px;height:6px;border-radius:50%;}
.af-dot-idle{background:var(--t3);}
.af-dot-run{background:var(--amber);animation:pulse 0.9s infinite;}
.af-dot-pause{background:var(--red);}
.af-dot-ok{background:var(--green);}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.25}}

/* ── BODY ── */
.af-body{flex:1;display:flex;overflow:hidden;min-height:0;}

/* ── BUTTONS ── */
.btn{
  display:inline-flex;align-items:center;gap:5px;padding:8px 15px;
  border-radius:var(--r);border:none;cursor:pointer;font-family:var(--body);
  font-size:12px;font-weight:500;transition:all 0.15s;white-space:nowrap;
}
.btn:disabled{opacity:0.35;cursor:not-allowed;}
.btn-amber{background:var(--amber);color:#000;font-weight:600;}
.btn-amber:hover:not(:disabled){background:var(--amber2);}
.btn-outline{background:transparent;border:1px solid var(--bd1);color:var(--t1);}
.btn-outline:hover:not(:disabled){border-color:var(--bd2);color:var(--t0);}
.btn-ghost{background:transparent;color:var(--t2);}
.btn-ghost:hover:not(:disabled){color:var(--t1);}
.btn-danger{background:var(--red-a);border:1px solid rgba(248,113,113,0.2);color:var(--red);}
.btn-danger:hover:not(:disabled){background:rgba(248,113,113,0.14);}
.btn-sm{padding:5px 10px;font-size:11px;}

/* ─────────────────────────────────────
   SPECFORGE
───────────────────────────────────── */
.sf{display:flex;height:100%;width:100%;overflow:hidden;}

/* SF sidebar */
.sf-side{
  width:210px;min-width:210px;background:var(--bg1);border-right:1px solid var(--bd1);
  display:flex;flex-direction:column;overflow:hidden;
}
.sf-phase-tabs{padding:8px 6px;display:flex;flex-direction:column;gap:1px;border-bottom:1px solid var(--bd1);}
.sf-ph{
  display:flex;align-items:center;justify-content:space-between;
  padding:7px 10px;border-radius:5px;cursor:pointer;transition:all 0.12s;
  font-family:var(--head);font-size:11px;font-weight:700;letter-spacing:0.4px;
}
.sf-ph:hover{background:var(--bg2);}
.sf-ph.active{background:var(--bg3);}
.sf-ph-pct{font-family:var(--mono);font-size:10px;opacity:0.6;}

.sf-steps{flex:1;overflow-y:auto;padding:6px;}
.sf-step{
  display:flex;align-items:flex-start;gap:7px;padding:6px 8px;border-radius:5px;
  cursor:pointer;transition:all 0.1s;margin-bottom:1px;
}
.sf-step:hover{background:var(--bg2);}
.sf-step.active{background:var(--bg3);}
.sf-step-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;margin-top:4px;}
.dp{background:var(--t3);}
.dr{background:var(--amber);animation:pulse 0.9s infinite;}
.dc{background:var(--green);}
.ds{background:var(--t2);}
.de{background:var(--red);}
.sf-sn{font-size:11px;color:var(--t1);line-height:1.3;}
.sf-step.active .sf-sn{color:var(--t0);}
.sf-sa{font-size:10px;color:var(--t2);font-family:var(--mono);margin-top:1px;}

.sf-side-btns{padding:8px 6px;border-top:1px solid var(--bd1);display:flex;flex-direction:column;gap:5px;}

/* SF content */
.sf-content{flex:1;display:flex;flex-direction:column;overflow:hidden;background:var(--bg0);}
.sf-ch{
  padding:14px 18px 12px;border-bottom:1px solid var(--bd1);
  background:rgba(4,7,14,0.85);backdrop-filter:blur(6px);flex-shrink:0;
}
.sf-ct{font-family:var(--head);font-size:18px;font-weight:700;color:var(--t0);margin-bottom:5px;}
.sf-cm{display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;}
.sf-badge{font-family:var(--mono);font-size:10px;padding:2px 7px;border-radius:4px;border:1px solid;letter-spacing:0.4px;}
.sf-badge-diag{border-color:var(--amber);color:var(--amber);background:var(--amber-a);}
.sf-cdesc{font-size:11px;color:var(--t2);}
.sf-cactions{display:flex;gap:6px;flex-wrap:wrap;}

.sf-cbody{flex:1;overflow-y:auto;padding:16px 18px;}

/* SF meta */
.sf-meta{
  width:270px;min-width:270px;background:var(--bg1);border-left:1px solid var(--bd1);
  display:flex;flex-direction:column;overflow:hidden;
}
.sf-mh{padding:10px 12px;border-bottom:1px solid var(--bd1);flex-shrink:0;}
.sf-mt{font-family:var(--head);font-size:10px;font-weight:700;color:var(--purple);letter-spacing:1.5px;text-transform:uppercase;}
.sf-ms{font-size:9px;color:var(--t2);font-family:var(--mono);margin-top:2px;}
.sf-mb{flex:1;overflow-y:auto;padding:8px;}
.sf-mc{background:var(--bg2);border:1px solid var(--bd1);border-radius:5px;margin-bottom:7px;overflow:hidden;}
.sf-mch{
  display:flex;align-items:center;justify-content:space-between;
  padding:6px 10px;border-bottom:1px solid var(--bd1);background:var(--purple-a);
}
.sf-mcs{font-family:var(--mono);font-size:9px;color:var(--purple);}
.sf-mct{font-family:var(--mono);font-size:9px;color:var(--t2);}
.sf-mcb{padding:8px 10px;font-size:11px;line-height:1.7;color:var(--t1);max-height:240px;overflow-y:auto;}
.sf-mcb h3{color:var(--purple);font-size:10px;font-family:var(--head);font-weight:700;margin:6px 0 3px;letter-spacing:0.5px;}
.sf-mcb ul,.sf-mcb li{padding-left:13px;margin:2px 0;}
.sf-me{display:flex;align-items:center;justify-content:center;height:100%;padding:30px;text-align:center;color:var(--t2);font-size:10px;font-family:var(--mono);line-height:1.6;}

/* SF Home */
.sf-home{
  flex:1;overflow-y:auto;
  background:radial-gradient(ellipse at 25% 30%,rgba(56,189,248,0.04) 0%,transparent 55%),
             radial-gradient(ellipse at 75% 70%,rgba(192,132,252,0.04) 0%,transparent 55%),
             var(--bg0);
  display:flex;align-items:center;justify-content:center;padding:30px 20px;
}
.sfh-wrap{width:100%;max-width:640px;}
.sfh-hero{text-align:center;margin-bottom:32px;}
.sfh-title{font-family:var(--head);font-size:42px;font-weight:800;color:var(--t0);letter-spacing:-1.5px;}
.sfh-title em{color:var(--amber);font-style:normal;}
.sfh-sub{font-family:var(--mono);font-size:10px;color:var(--t2);letter-spacing:3px;text-transform:uppercase;margin-top:6px;}
.sfh-pills{display:flex;gap:7px;justify-content:center;margin-top:14px;}
.sfh-pill{
  font-family:var(--head);font-size:10px;font-weight:700;padding:3px 10px;
  border-radius:999px;letter-spacing:0.5px;
}
.sfh-panel{background:var(--bg1);border:1px solid var(--bd1);border-radius:9px;padding:20px;margin-bottom:14px;}
.sfh-panel h3{font-family:var(--head);font-size:14px;font-weight:700;color:var(--t0);margin-bottom:14px;}
.sf-inp{
  width:100%;background:var(--bg0);border:1px solid var(--bd1);color:var(--t0);
  padding:8px 12px;border-radius:5px;font-family:var(--body);font-size:12px;
  margin-bottom:8px;outline:none;transition:border-color 0.2s;
}
.sf-inp:focus{border-color:var(--bd2);}
.sf-ta{
  width:100%;background:var(--bg0);border:1px solid var(--bd1);color:var(--t0);
  padding:8px 12px;border-radius:5px;font-family:var(--body);font-size:12px;
  margin-bottom:12px;outline:none;resize:vertical;min-height:80px;transition:border-color 0.2s;
}
.sf-ta:focus{border-color:var(--bd2);}
.sf-saved{
  display:flex;align-items:center;justify-content:space-between;
  padding:9px 12px;background:var(--bg2);border:1px solid var(--bd1);
  border-radius:6px;cursor:pointer;transition:border-color 0.15s;margin-bottom:5px;
}
.sf-saved:hover{border-color:var(--bd2);}
.sf-saved-name{font-size:12px;color:var(--t0);font-weight:500;}
.sf-saved-info{font-family:var(--mono);font-size:9px;color:var(--t2);margin-top:2px;}
.sf-pbar{display:flex;gap:3px;}
.sf-pseg{height:3px;width:16px;border-radius:999px;}

/* ─────────────────────────────────────
   WORKBENCH
───────────────────────────────────── */
.wb{flex:1;display:flex;height:100%;overflow:hidden;}
.wb-panel{
  flex:1;display:flex;flex-direction:column;overflow:hidden;background:var(--bg0);
}
.wb-ph{
  padding:14px 18px 12px;border-bottom:1px solid var(--bd1);
  flex-shrink:0;background:rgba(4,7,14,0.85);backdrop-filter:blur(6px);
}
.wb-pt{
  font-family:var(--head);font-size:16px;font-weight:700;color:var(--t0);margin-bottom:4px;
}
.wb-pd{font-size:11px;color:var(--t2);margin-bottom:10px;}
.wb-fields{padding:16px 18px;display:flex;flex-direction:column;gap:10px;border-bottom:1px solid var(--bd1);flex-shrink:0;}
.wb-fl{font-size:11px;font-weight:500;color:var(--t1);margin-bottom:4px;font-family:var(--head);}
.wb-inp{
  width:100%;background:var(--bg1);border:1px solid var(--bd1);color:var(--t0);
  padding:8px 11px;border-radius:5px;font-family:var(--body);font-size:12px;
  outline:none;transition:border-color 0.2s;
}
.wb-inp:focus{border-color:var(--bd2);}
.wb-ta{
  width:100%;background:var(--bg1);border:1px solid var(--bd1);color:var(--t0);
  padding:8px 11px;border-radius:5px;font-family:var(--body);font-size:12px;
  outline:none;resize:vertical;min-height:70px;transition:border-color 0.2s;
}
.wb-ta:focus{border-color:var(--bd2);}
.wb-sel{
  width:100%;background:var(--bg1);border:1px solid var(--bd1);color:var(--t0);
  padding:8px 11px;border-radius:5px;font-family:var(--body);font-size:12px;outline:none;
}
.wb-actions{display:flex;gap:6px;margin-top:4px;}
.wb-out{flex:1;overflow-y:auto;padding:16px 18px;}

/* ─────────────────────────────────────
   SHARED OUTPUT
───────────────────────────────────── */
.out-box{background:var(--bg1);border:1px solid var(--bd1);border-radius:var(--r);overflow:hidden;}
.out-tb{
  display:flex;align-items:center;justify-content:space-between;
  padding:7px 12px;background:var(--bg2);border-bottom:1px solid var(--bd1);
}
.out-lbl{font-family:var(--mono);font-size:9px;color:var(--t2);letter-spacing:0.5px;}
.out-body{
  padding:16px 18px;font-size:13px;line-height:1.85;color:var(--t1);
  max-height:calc(100vh - 280px);overflow-y:auto;
}
.out-body h1{font-family:var(--head);font-size:17px;color:var(--t0);margin:16px 0 7px;font-weight:700;}
.out-body h2{font-family:var(--head);font-size:14px;color:var(--t0);margin:14px 0 5px;padding-bottom:4px;border-bottom:1px solid var(--bd1);font-weight:700;}
.out-body h3{font-size:12px;color:var(--amber);margin:11px 0 4px;font-family:var(--head);font-weight:700;}
.out-body h4{font-size:11px;color:var(--sky);margin:9px 0 3px;font-family:var(--head);font-weight:600;}
.out-body p{margin:4px 0;color:var(--t1);}
.out-body strong{color:var(--t0);font-weight:600;}
.out-body em{font-style:italic;}
.out-body code{font-family:var(--mono);background:var(--bg3);padding:1px 5px;border-radius:3px;font-size:10.5px;color:var(--sky);}
.cpre{background:var(--bg0);border:1px solid var(--bd1);border-radius:5px;margin:9px 0;overflow:hidden;}
.clang{background:var(--bg2);padding:3px 11px;font-family:var(--mono);font-size:9px;color:var(--t2);border-bottom:1px solid var(--bd1);}
.cpre pre{padding:10px 13px;overflow-x:auto;}
.cpre pre code{background:none;padding:0;color:var(--t0);font-size:11px;line-height:1.7;}
.out-body table{width:100%;border-collapse:collapse;margin:9px 0;font-size:11.5px;}
.out-body th{background:var(--bg2);color:var(--t0);padding:6px 9px;text-align:left;border:1px solid var(--bd1);font-family:var(--head);font-size:10px;font-weight:700;}
.out-body td{padding:5px 9px;border:1px solid var(--bd1);color:var(--t1);}
.out-body tr:nth-child(even) td{background:rgba(255,255,255,0.013);}
.out-body li{margin:2px 0 2px 16px;}
.out-body hr{border:none;border-top:1px solid var(--bd1);margin:12px 0;}
.out-body blockquote{border-left:2px solid var(--amber);padding:6px 11px;margin:8px 0;background:var(--amber-a);border-radius:0 4px 4px 0;}
.ck{display:flex;align-items:center;gap:6px;padding:2px 0;font-size:12px;color:var(--t2);}
.ck.done{color:var(--green);}

/* Spinner / empty */
.spinning{display:flex;align-items:center;gap:10px;padding:20px 18px;color:var(--amber);font-family:var(--mono);font-size:11px;}
.spin{width:13px;height:13px;border:2px solid rgba(245,158,11,0.2);border-top-color:var(--amber);border-radius:50%;animation:rot 0.7s linear infinite;}
@keyframes rot{to{transform:rotate(360deg)}}
.empty{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:50px 30px;color:var(--t2);text-align:center;gap:9px;}
.empty-icon{font-size:24px;opacity:0.25;}
.empty-txt{font-size:12px;}

.toast{
  position:fixed;bottom:18px;right:18px;background:var(--green);color:#000;
  padding:6px 13px;border-radius:5px;font-size:11px;font-family:var(--mono);
  z-index:9999;animation:fadeup 0.2s ease;
}
@keyframes fadeup{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
`;

// ═══════════════════════════════════════════════════════════════════════
// WORKBENCH TOOL PANEL
// ═══════════════════════════════════════════════════════════════════════
function WbTool({ tool }) {
  const [fields, setFields] = useState({});
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(false);

  const setF = (id, val) => setFields(p => ({ ...p, [id]: val }));

  const run = async () => {
    setLoading(true); setError(""); setOutput("");
    try {
      const prompt = tool.buildPrompt(fields);
      const res = await callAI(tool.system, prompt, 3500);
      setOutput(res);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const copy = () => {
    navigator.clipboard.writeText(output);
    setToast(true);
    setTimeout(() => setToast(false), 2000);
  };

  return (
    <div className="wb-panel">
      <div className="wb-ph">
        <div className="wb-pt" style={{ color: tool.color }}>{tool.icon} {tool.label}</div>
        <div className="wb-pd">{tool.desc}</div>
        <div className="wb-fields" style={{ padding: "0 0 12px 0", border: "none" }}>
          {tool.fields.map(f => (
            <div key={f.id}>
              <div className="wb-fl">{f.label}</div>
              {f.type === "textarea" ? (
                <textarea className="wb-ta" placeholder={f.placeholder}
                  value={fields[f.id] || ""} onChange={e => setF(f.id, e.target.value)} />
              ) : f.type === "select" ? (
                <select className="wb-sel" value={fields[f.id] || f.options[0]}
                  onChange={e => setF(f.id, e.target.value)}>
                  {f.options.map(o => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input className="wb-inp" type="text" placeholder={f.placeholder}
                  value={fields[f.id] || ""} onChange={e => setF(f.id, e.target.value)} />
              )}
            </div>
          ))}
          <div className="wb-actions">
            <button className="btn btn-amber" onClick={run} disabled={loading}>
              {loading ? "Running…" : `▶ Run ${tool.label}`}
            </button>
            {output && (
              <>
                <button className="btn btn-outline btn-sm" onClick={copy}>Copy</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setOutput("")}>Clear</button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="wb-out">
        {loading ? (
          <div className="spinning"><div className="spin" /><span>Generating {tool.label}…</span></div>
        ) : error ? (
          <div className="empty"><div className="empty-icon">⚠</div><div className="empty-txt" style={{ color: "var(--red)" }}>{error}</div></div>
        ) : output ? (
          <div className="out-box">
            <div className="out-tb">
              <span className="out-lbl">OUTPUT · {tool.label.toUpperCase()}</span>
              <button className="btn btn-ghost btn-sm" style={{ fontSize: 10 }} onClick={copy}>Copy</button>
            </div>
            <div className="out-body" dangerouslySetInnerHTML={{ __html: renderMd(output) }} />
          </div>
        ) : (
          <div className="empty">
            <div className="empty-icon">{tool.icon}</div>
            <div className="empty-txt">Fill in the fields above and run the agent</div>
          </div>
        )}
      </div>
      {toast && <div className="toast">✓ Copied</div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SPECFORGE HOME
// ═══════════════════════════════════════════════════════════════════════
function SfHome({ onStart, onLoad, saved }) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const del = async (e, id) => {
    e.stopPropagation();
    try { await window.storage.delete(`af_sf:${id}`); } catch(_) {}
    onLoad(null); // trigger refresh
  };
  return (
    <div className="sf-home">
      <div className="sfh-wrap">
        <div className="sfh-hero">
          <div className="sfh-title">Spec<em>Forge</em></div>
          <div className="sfh-sub">Spec-Driven Development Pipeline</div>
          <div className="sfh-pills">
            {SF_PHASES.map(ph => (
              <div key={ph.id} className="sfh-pill"
                style={{ border: `1px solid ${ph.color}50`, color: ph.color, background: ph.glow }}>
                {ph.label}
              </div>
            ))}
          </div>
        </div>
        <div className="sfh-panel">
          <h3>New Spec Project</h3>
          <input className="sf-inp" placeholder="Project name" value={name} onChange={e => setName(e.target.value)} />
          <textarea className="sf-ta" placeholder="Describe what you're building — problem, users, business context, key goals..."
            value={desc} onChange={e => setDesc(e.target.value)} />
          <button className="btn btn-amber" onClick={() => onStart(name, desc)} disabled={!name.trim()}>
            ▶ Create Spec Project
          </button>
        </div>
        {saved.length > 0 && (
          <div className="sfh-panel">
            <h3>Resume Project</h3>
            {saved.map(p => {
              const total = SF_PHASES.reduce((a, ph) => a + ph.steps.length, 0);
              const done = Object.values(p.stepStatus || {}).filter(s => ["complete","skipped"].includes(s)).length;
              return (
                <div key={p.id} className="sf-saved" onClick={() => onLoad(p)}>
                  <div>
                    <div className="sf-saved-name">{p.name}</div>
                    <div className="sf-saved-info">{done}/{total} steps · {new Date(p.updated||p.created).toLocaleDateString()}</div>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <div className="sf-pbar">
                      {SF_PHASES.map(ph => {
                        const pr = ph.steps.filter(s =>
                          ["complete","skipped"].includes((p.stepStatus||{})[`${ph.id}:${s.id}`])
                        ).length / ph.steps.length;
                        return <div key={ph.id} className="sf-pseg" style={{ background: pr > 0 ? ph.color : "var(--bd1)", opacity: pr>0 ? 0.4+pr*0.6 : 0.3 }} />;
                      })}
                    </div>
                    <button className="btn btn-ghost btn-sm" style={{ color:"var(--red)",padding:"1px 6px" }}
                      onClick={e => del(e, p.id)}>✕</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SPECFORGE WORKBENCH
// ═══════════════════════════════════════════════════════════════════════
function SfWorkbench({ project, onHome, onStatusChange }) {
  const [activePhase, setActivePhase] = useState(project.activePhase || "requirements");
  const [activeStep, setActiveStep] = useState(project.activeStep || "biz-context");
  const [outputs, setOutputs] = useState(project.outputs || {});
  const [stepStatus, setStepStatus] = useState(project.stepStatus || {});
  const [metaInsights, setMetaInsights] = useState(project.metaInsights || {});
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [toast, setToast] = useState(false);
  const abortRef = useRef(false);

  const k = (ph, st) => `${ph}:${st}`;
  const st = (ph, step) => stepStatus[k(ph, step)] || "pending";

  const save = useCallback(async (ovr = {}) => {
    try {
      await window.storage.set(`af_sf:${project.id}`, JSON.stringify({
        ...project, outputs, stepStatus, metaInsights, activePhase, activeStep,
        updated: new Date().toISOString(), ...ovr
      }));
    } catch(_) {}
  }, [project, outputs, stepStatus, metaInsights, activePhase, activeStep]);

  useEffect(() => { save(); }, [outputs, stepStatus]);

  const buildCtx = () => {
    let ctx = `# PROJECT\n**Name**: ${project.name}\n**Description**: ${project.description}\n`;
    for (const ph of SF_PHASES)
      for (const s of ph.steps) {
        const out = outputs[k(ph.id, s.id)];
        if (out) ctx += `\n\n---\n## [${ph.label.toUpperCase()}] ${s.label}\n${out}`;
      }
    return ctx;
  };

  const runAgent = async (phId, stId) => {
    const key = k(phId, stId);
    setStepStatus(p => ({ ...p, [key]: "running" }));
    onStatusChange("running");
    try {
      const ctx = buildCtx();
      const ph = SF_PHASES.find(p => p.id === phId);
      const step = ph?.steps.find(s => s.id === stId);
      const sys = SF_PROMPTS[stId] || `You are a specialist agent for ${step?.label}. Generate comprehensive professional documentation.`;
      const res = await callAI(sys, `Project Context:\n\n${ctx}\n\nGenerate complete, detailed ${step?.label} documentation. Be specific, thorough, and professional.`, 4000);
      setOutputs(p => ({ ...p, [key]: res }));
      setStepStatus(p => ({ ...p, [key]: "complete" }));
      runMeta(phId, stId, res, ctx);
      return res;
    } catch (e) {
      setStepStatus(p => ({ ...p, [k(phId, stId)]: "error" }));
      setOutputs(p => ({ ...p, [k(phId, stId)]: `⚠ Error: ${e.message}` }));
    } finally { onStatusChange("idle"); }
  };

  const runMeta = async (phId, stId, out, ctx) => {
    const ph = SF_PHASES.find(p => p.id === phId);
    const step = ph?.steps.find(s => s.id === stId);
    try {
      const res = await callAI(META_SYS,
        `Phase: ${phId} | Step: ${step?.label}\n\nOutput:\n${out.slice(0,2500)}\n\nContext:\n${ctx.slice(0,1500)}`,
        500);
      if (res) {
        const key = k(phId, stId);
        setMetaInsights(p => ({ ...p, [key]: { text: res, ts: new Date().toLocaleTimeString() } }));
      }
    } catch(_) {}
  };

  const runStep = async (phId, stId) => {
    if (isRunning) return;
    setIsRunning(true); abortRef.current = false;
    await runAgent(phId, stId);
    setIsRunning(false); onStatusChange("idle");
  };

  const runPhase = async (phId) => {
    if (isRunning) return;
    setIsRunning(true); setIsPaused(false); abortRef.current = false;
    const ph = SF_PHASES.find(p => p.id === phId);
    for (const step of ph.steps) {
      if (abortRef.current) break;
      setActiveStep(step.id);
      await runAgent(phId, step.id);
      await new Promise(r => setTimeout(r, 300));
    }
    setIsRunning(false); onStatusChange("idle");
  };

  const runAll = async () => {
    if (isRunning) return;
    setIsRunning(true); setIsPaused(false); abortRef.current = false;
    for (const ph of SF_PHASES) {
      if (abortRef.current) break;
      setActivePhase(ph.id);
      for (const step of ph.steps) {
        if (abortRef.current) break;
        setActiveStep(step.id);
        await runAgent(ph.id, step.id);
        await new Promise(r => setTimeout(r, 300));
      }
    }
    setIsRunning(false); onStatusChange("idle");
  };

  const pause = () => { abortRef.current = true; setIsPaused(true); setIsRunning(false); onStatusChange("paused"); };
  const skip = (ph, s) => setStepStatus(p => ({ ...p, [k(ph, s)]: "skipped" }));
  const clear = (ph, s) => {
    const key = k(ph, s);
    setOutputs(p => { const n={...p}; delete n[key]; return n; });
    setStepStatus(p => { const n={...p}; delete n[key]; return n; });
    setMetaInsights(p => { const n={...p}; delete n[key]; return n; });
  };
  const copy = (txt) => { navigator.clipboard.writeText(txt); setToast(true); setTimeout(()=>setToast(false),2000); };

  const getPct = (phId) => {
    const ph = SF_PHASES.find(p => p.id === phId);
    const done = ph.steps.filter(s => ["complete","skipped"].includes(st(phId, s.id))).length;
    return Math.round((done/ph.steps.length)*100);
  };

  const curPh = SF_PHASES.find(p => p.id === activePhase);
  const curSt = curPh?.steps.find(s => s.id === activeStep);
  const curKey = k(activePhase, activeStep);
  const curOut = outputs[curKey];
  const curStat = st(activePhase, activeStep);
  const curMeta = metaInsights[curKey];

  const allMeta = Object.entries(metaInsights)
    .filter(([,v]) => v?.text)
    .map(([k, v]) => {
      const [phId, stId] = k.split(":");
      const ph = SF_PHASES.find(p => p.id === phId);
      const step = ph?.steps.find(s => s.id === stId);
      return { key: k, phLabel: ph?.label, stLabel: step?.label, ...v };
    }).reverse();

  return (
    <div className="sf" style={{ flex:1 }}>
      {/* Sidebar */}
      <div className="sf-side">
        <div className="sf-phase-tabs">
          {SF_PHASES.map(ph => (
            <div key={ph.id} className={`sf-ph ${activePhase===ph.id?"active":""}`}
              style={{ color: ph.color }}
              onClick={() => { setActivePhase(ph.id); setActiveStep(ph.steps[0].id); }}>
              <span>{ph.label}</span>
              <span className="sf-ph-pct" style={{ color: getPct(ph.id)===100?ph.color:"var(--t2)" }}>{getPct(ph.id)}%</span>
            </div>
          ))}
        </div>
        <div className="sf-steps">
          {curPh?.steps.map(step => {
            const s = st(activePhase, step.id);
            return (
              <div key={step.id} className={`sf-step ${activeStep===step.id?"active":""}`}
                onClick={() => setActiveStep(step.id)}>
                <div className={`sf-step-dot d${s[0]}`} />
                <div>
                  <div className="sf-sn">{step.label}</div>
                  <div className="sf-sa">{step.agent}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="sf-side-btns">
          <button className="btn btn-amber" style={{ justifyContent:"center" }}
            onClick={() => runPhase(activePhase)} disabled={isRunning}>
            ▶ Run {curPh?.label}
          </button>
          {isRunning
            ? <button className="btn btn-danger btn-sm" style={{ justifyContent:"center" }} onClick={pause}>⏸ Pause</button>
            : <button className="btn btn-outline btn-sm" style={{ justifyContent:"center" }}
                onClick={runAll} disabled={isRunning}>⚡ Run All Phases</button>
          }
          <button className="btn btn-ghost btn-sm" style={{ justifyContent:"center" }} onClick={onHome}>← Back</button>
        </div>
      </div>

      {/* Content */}
      <div className="sf-content">
        {curSt ? (
          <>
            <div className="sf-ch">
              <div className="sf-ct">{curSt.label}</div>
              <div className="sf-cm">
                <span className="sf-badge"
                  style={{ borderColor:`${curPh?.color}40`, color:curPh?.color, background:curPh?.glow }}>
                  {curSt.agent}
                </span>
                {curSt.diagram && <span className="sf-badge sf-badge-diag">Diagram Output</span>}
              </div>
              <div className="sf-cactions">
                <button className="btn btn-amber" onClick={() => runStep(activePhase, activeStep)} disabled={isRunning}>
                  {curStat==="running" ? "Running…" : curStat==="complete" ? "↺ Re-run" : "▶ Run Agent"}
                </button>
                {curStat!=="running" && curStat!=="skipped" &&
                  <button className="btn btn-outline btn-sm" onClick={() => skip(activePhase, activeStep)} disabled={isRunning}>Skip</button>}
                {curOut && <>
                  <button className="btn btn-outline btn-sm" onClick={() => copy(curOut)}>Copy</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => clear(activePhase, activeStep)} disabled={isRunning}>Clear</button>
                </>}
              </div>
            </div>
            <div className="sf-cbody">
              {curStat==="running"
                ? <div className="spinning"><div className="spin"/><span>{curSt.agent} generating…</span></div>
                : curOut
                  ? <div className="out-box">
                      <div className="out-tb">
                        <span className="out-lbl">OUTPUT · {curSt.agent.toUpperCase()} · {curStat.toUpperCase()}</span>
                        <button className="btn btn-ghost btn-sm" style={{fontSize:10}} onClick={() => copy(curOut)}>Copy</button>
                      </div>
                      <div className="out-body" dangerouslySetInnerHTML={{ __html: renderMd(curOut) }} />
                    </div>
                  : <div className="empty">
                      <div className="empty-icon">{curSt.icon}</div>
                      <div className="empty-txt">Run the <strong style={{color:"var(--t0)"}}>{curSt.agent}</strong> to generate {curSt.label}</div>
                      {curStat==="skipped" && <div style={{fontSize:10,color:"var(--t2)"}}>Step was skipped.</div>}
                    </div>
              }
            </div>
          </>
        ) : (
          <div className="empty" style={{flex:1}}><div className="empty-icon">◈</div><div className="empty-txt">Select a step</div></div>
        )}
      </div>

      {/* Meta panel */}
      <div className="sf-meta">
        <div className="sf-mh">
          <div className="sf-mt">Meta-Intelligence</div>
          <div className="sf-ms">Continuous arch. learning agent</div>
        </div>
        <div className="sf-mb">
          {allMeta.length === 0
            ? <div className="sf-me">Run steps to activate<br/>the meta-intelligence agent</div>
            : allMeta.map(({ key, phLabel, stLabel, text, ts }) => (
                <div key={key} className="sf-mc">
                  <div className="sf-mch">
                    <span className="sf-mcs">{phLabel} · {stLabel}</span>
                    <span className="sf-mct">{ts}</span>
                  </div>
                  <div className="sf-mcb" dangerouslySetInnerHTML={{ __html: renderMd(text) }} />
                </div>
              ))
          }
        </div>
      </div>

      {toast && <div className="toast">✓ Copied</div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// ROOT APP
// ═══════════════════════════════════════════════════════════════════════
export default function ArchForge() {
  const [mode, setMode] = useState("specforge"); // "specforge" | "workbench"
  const [wbTool, setWbTool] = useState("diagrammer");
  const [sfView, setSfView] = useState("home"); // "home" | "workbench"
  const [sfProject, setSfProject] = useState(null);
  const [sfSaved, setSfSaved] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | running | paused
  const [toast, setToast] = useState(false);

  useEffect(() => { loadSaved(); }, []);

  const loadSaved = async () => {
    try {
      const res = await window.storage.list("af_sf:");
      const projs = [];
      for (const key of (res?.keys || [])) {
        try {
          const d = await window.storage.get(key);
          if (d?.value) projs.push(JSON.parse(d.value));
        } catch(_) {}
      }
      projs.sort((a,b) => new Date(b.updated||b.created) - new Date(a.updated||a.created));
      setSfSaved(projs);
    } catch(_) {}
  };

  const startProject = async (name, desc) => {
    const id = Date.now().toString();
    const proj = { id, name, description: desc, outputs:{}, stepStatus:{}, metaInsights:{},
      activePhase:"requirements", activeStep:"biz-context",
      created: new Date().toISOString(), updated: new Date().toISOString() };
    try { await window.storage.set(`af_sf:${id}`, JSON.stringify(proj)); } catch(_) {}
    setSfProject(proj);
    setSfView("workbench");
    await loadSaved();
  };

  const loadProject = async (p) => {
    if (!p) { await loadSaved(); return; }
    setSfProject(p);
    setSfView("workbench");
  };

  const activeTool = WB_TOOLS.find(t => t.id === wbTool);

  const statusLabel = () => {
    if (status === "running") return "Running";
    if (status === "paused") return "Paused";
    return "Ready";
  };
  const dotClass = status === "running" ? "af-dot-run" : status === "paused" ? "af-dot-pause" : "af-dot-idle";

  return (
    <div className="af">
      <style>{CSS}</style>

      {/* ── TOP BAR ── */}
      <div className="af-topbar">
        <div className="af-logo">Arch<em>Forge</em></div>

        {/* Mode switcher */}
        <div className="af-modes">
          <div className={`af-mode ${mode==="specforge"?"active":""}`}
            onClick={() => setMode("specforge")}>
            <span className="af-mode-icon">◈</span> SpecForge
          </div>
          <div className="af-mode-sep" />
          <div className={`af-mode ${mode==="workbench"?"active":""}`}
            onClick={() => setMode("workbench")}>
            <span className="af-mode-icon">⬡</span> Workbench
          </div>
        </div>

        {/* Workbench tool tabs — only show when in workbench mode */}
        {mode === "workbench" && (
          <>
            <div className="af-mode-sep" style={{ margin: "0 8px" }} />
            <div className="af-wb-tools">
              {WB_TOOLS.map(t => (
                <div key={t.id} className={`af-wt ${wbTool===t.id?"active":""}`}
                  style={wbTool===t.id ? { color: t.color } : {}}
                  onClick={() => setWbTool(t.id)}>
                  <span className="af-wt-icon">{t.icon}</span>
                  <span>{t.label}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* SpecForge status — only show when in specforge workbench */}
        {mode === "specforge" && sfView === "workbench" && (
          <>
            <div className="af-mode-sep" style={{ margin: "0 10px" }} />
            <div style={{ fontSize:11,color:"var(--t2)",fontFamily:"var(--mono)" }}>{sfProject?.name}</div>
          </>
        )}

        {/* Right status */}
        <div className="af-topbar-right">
          <div className="af-status">
            <div className={`af-dot ${dotClass}`} />
            <span>{statusLabel()}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ── */}
      <div className="af-body">
        {mode === "specforge" ? (
          sfView === "home" ? (
            <SfHome
              onStart={startProject}
              onLoad={loadProject}
              saved={sfSaved}
            />
          ) : (
            <SfWorkbench
              project={sfProject}
              onHome={() => { setSfView("home"); loadSaved(); }}
              onStatusChange={setStatus}
            />
          )
        ) : (
          <div className="wb">
            {activeTool && <WbTool key={activeTool.id} tool={activeTool} />}
          </div>
        )}
      </div>

      {toast && <div className="toast">✓ Copied</div>}
    </div>
  );
}
