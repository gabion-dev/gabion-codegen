// src/manifest-schema.ts
/**
 * Gabion Manifest — the schema of gabion.manifest.json, the types derived
 * from it, and the names its object and enum schemas carry across
 * languages.
 *
 * The schema is the single source: every TypeScript type below is
 * inferred from it, and the Java records the backend reads the manifest
 * into are generated from it (generate-manifest-records.ts), so the shape
 * a reader is promised and the shape the reader checks cannot drift apart
 * — on either side of the language boundary. Objects are strict: a key
 * the schema does not know is refused, not dropped. The manifest is
 * written back after it is read, and a silently dropped key would be
 * lost data, while a silently accepted one is a typo nobody sees.
 *
 * The schema lives in this package rather than in the development
 * runtime because the production build of a project — a clean clone with
 * nothing but a JDK and Node.js — generates the backend's manifest records
 * from it, and the runtime is not there. The runtime depends on this
 * package for the same schema.
 *
 * Numbers that order things (navOrder, order) are integers: the Java
 * side reads them as int, and a fraction accepted here would be refused
 * there — one schema must mean one thing in both languages.
 */

import { z } from "zod";

/** Access level for pages and modules. */
export const pageSpaceSchema = z.enum(["public", "protected", "admin", "super-admin"]);
export type PageSpace = z.infer<typeof pageSpaceSchema>;

/** Where a page is linked from in the site's own navigation. */
export const navPlacementSchema = z.enum(["header", "footer"]);
export type NavPlacement = z.infer<typeof navPlacementSchema>;

const stringList = z.array(z.string()).readonly();

/**
 * A Maven coordinate `group:artifact:version` — three non-empty parts,
 * no whitespace. Only the shape is judged here: whether the artifact
 * exists is the build's question, answered by Gradle resolution.
 */
const mavenCoordinateSchema = z
  .string()
  .regex(/^[^\s:]+:[^\s:]+:[^\s:]+$/, "a Maven coordinate group:artifact:version");

/**
 * An address a page used to answer at, before it was renamed or before
 * the page that stood there was taken down and this one took its readers
 * over. The backend answers a request for it with a permanent redirect to
 * the page's present address, so a published link — a search result, a
 * bookmark, a letter — keeps leading somewhere.
 */
export const manifestFormerAddressSchema = z
  .strictObject({
    /** The former path, as it was written in `path` then. */
    path: z.string(),
    /**
     * The site the former address belonged to, when it is not the page's
     * own: a page that moved between two sites of one application. Absent
     * means the sites the page itself belongs to.
     */
    site: z.string().optional(),
  })
  .readonly();
export type ManifestFormerAddress = z.infer<typeof manifestFormerAddressSchema>;

/**
 * The picture of a page's own link-preview card. Declared whole: a
 * platform lays the card out from the stated size before the file
 * arrives, and a picture nobody described is a hole in a card a screen
 * reader reads.
 */
export const manifestCardImageSchema = z
  .strictObject({
    /** Absolute static path of a raster file, as the browser requests it. */
    path: z.string(),
    /** Width of the picture in pixels. */
    width: z.int(),
    /** Height of the picture in pixels. */
    height: z.int(),
    /** What the picture shows, for a reader who cannot see it. */
    alt: z.string(),
  })
  .readonly();
export type ManifestCardImage = z.infer<typeof manifestCardImageSchema>;

/** Page entry within a Gabion module manifest. */
export const manifestPageSchema = z
  .strictObject({
    name: z.string(),
    path: z.string().nullable(),
    /**
     * The page's name: its navigation label, its browser-tab title and the
     * title of its Markdown form. Required for every page with a path — the
     * backend refuses to start without it rather than invent one.
     */
    title: z.string().optional(),
    /**
     * What the page covers, for someone reading a list of results rather
     * than the page: meta description, site index notes, Markdown front
     * matter. Absent means none is published.
     */
    description: z.string().optional(),
    /** Where the page is linked from; absent means nowhere. */
    nav: z.array(navPlacementSchema).readonly().optional(),
    /** Sort order within navigation and within the site index. */
    navOrder: z.int().nullable().optional(),
    /** Override space for this specific page (defaults to module space). */
    space: pageSpaceSchema.optional(),
    /**
     * The site the page belongs to, by the identifier a module declares
     * through the hosting contract. Absent means every site — and on an
     * application that does not tell sites apart, every page is absent of
     * it. Two pages may share a path only when each names a different site;
     * the backend refuses anything else at startup.
     */
    site: z.string().optional(),
    /**
     * The link-preview card's own title, when it should read differently
     * from the page's title — a card is read on its own, in a chat or a
     * feed. Absent means the card repeats the title. Public pages only: the
     * backend refuses card text on any other page at startup.
     */
    cardTitle: z.string().optional(),
    /**
     * The link-preview card's own description; absent means the card
     * repeats the page's description. Public pages only, as cardTitle.
     */
    cardDescription: z.string().optional(),
    /**
     * The link-preview card's own picture; absent means the card shows the
     * brand's picture, or none when the brand declares none. Public pages
     * only, as cardTitle.
     */
    cardImage: manifestCardImageSchema.optional(),
    /**
     * The addresses this page used to answer at; each answers with a
     * permanent redirect to `path`. Public pages only: the backend refuses
     * the field on any other page at startup, and refuses a former address
     * that a page of the same site still answers at or that two pages
     * claim.
     */
    movedFrom: z.array(manifestFormerAddressSchema).readonly().optional(),
  })
  .readonly();
export type ManifestPage = z.infer<typeof manifestPageSchema>;

/** Section entry for aggregator pages (account/admin/super-admin/user-detail). */
export const manifestSectionSchema = z
  .strictObject({
    id: z.string(),
    label: z.string(),
    order: z.int(),
  })
  .readonly();
export type ManifestSection = z.infer<typeof manifestSectionSchema>;

const sectionList = z.array(manifestSectionSchema).readonly();

/** Sections contributed by a module to aggregator pages. */
export const manifestSectionsSchema = z
  .strictObject({
    account: sectionList.optional(),
    admin: sectionList.optional(),
    "super-admin": sectionList.optional(),
    "user-detail": sectionList.optional(),
  })
  .readonly();
export type ManifestSections = z.infer<typeof manifestSectionsSchema>;

/**
 * A business action a module gates with the authorization contract,
 * declared so the administrator's screen can offer it. The identifier is
 * `<module>.<action>` with the module's unscoped name (`@gabion/voicemail-standard`
 * declares `voicemail-standard.listen`): grants are stored under it, so it
 * never changes between releases — a changed identifier silently drops
 * every grant. The backend refuses an identifier outside the module's
 * own prefix and two modules claiming one identifier.
 */
export const manifestPermissionSchema = z
  .strictObject({
    id: z.string(),
    /** What the action lets a user do, for the administrator's screen. */
    label: z.string(),
    /**
     * The role whose holders may perform the action until an administrator
     * decides otherwise for this installation; the role hierarchy applies,
     * so `USER` means every signed-in user. Absent means nobody until
     * granted — the module's own default, not the installation's decision.
     */
    defaultRole: z.string().optional(),
  })
  .readonly();
export type ManifestPermission = z.infer<typeof manifestPermissionSchema>;

/**
 * A widget a module keeps on the pages of the site — a chat window, a
 * call button — rather than on a page of its own. The framework's layout
 * renders every widget of a page after the starter's body, so neither the
 * starter nor any page knows which modules exist and replacing the
 * starter keeps the widgets. The markup follows the convention of
 * aggregator sections: `modules_templates/{styleDir}/site-widget/{id}.html`
 * holds the fragment `site-widget-{id}`. Whether the widget appears on a
 * given render is the module's decision inside the fragment — its own
 * bean answers, as any template may ask one.
 */
export const manifestSiteWidgetSchema = z
  .strictObject({
    /** Lowercase words joined by hyphens; names the template and the fragment. */
    id: z.string(),
    /** Where the widget stands among the widgets of a page: lower first. */
    order: z.int(),
    /**
     * The spaces whose pages carry the widget. A page the manifest does
     * not route — a module controller's own sub-page, the themed 404 —
     * counts as the space of its parent page when it has one, else as
     * `protected`, the security default for any address.
     */
    spaces: z.array(pageSpaceSchema).min(1).readonly(),
  })
  .readonly();
export type ManifestSiteWidget = z.infer<typeof manifestSiteWidgetSchema>;

/**
 * A name the database knows a table or a column by, as a migration
 * writes it unquoted: a lowercase letter, then lowercase letters, digits
 * and underscores. The backend builds SQL from these names, so nothing
 * that is not a plain identifier is accepted.
 */
const sqlIdentifierSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, "a lowercase SQL identifier (letters, digits, underscores)");

/** What can be done with the rows of a table. */
export const tableOperationSchema = z.enum(["select", "insert", "update", "delete"]);
export type TableOperation = z.infer<typeof tableOperationSchema>;

/**
 * What work that acts for no person may do with a table of personal
 * data: a retention sweep deleting expired rows, a recovery job reading
 * what a dead instance left behind. Such work runs under a database role
 * of its own, and the generated protection lets that role perform the
 * listed operations on this table and nothing else — an operation not
 * listed here is refused by the database, whatever the code asks for.
 */
export const manifestSystemAccessSchema = z
  .strictObject({
    /** The operations the system role may perform on the table's rows. */
    operations: z.array(tableOperationSchema).min(1).readonly(),
    /** Which work needs them and why it cannot act for a person. */
    reason: z.string().min(1),
  })
  .readonly();
export type ManifestSystemAccess = z.infer<typeof manifestSystemAccessSchema>;

/**
 * A table whose rows are about people: every row says which person it is
 * about and which business it belongs to. The module's migration only
 * creates the table with these columns; the framework's migration step
 * protects it from the declaration — row-level security enabled and
 * forced, one generated policy, the indexes the policy reads through and
 * the application role's grants. A module never writes a policy itself:
 * a hand-written one is refused.
 *
 * With the protection in place the database returns a row only inside a
 * transaction that names this person and this business, and accepts a
 * row only for them. Code that forgot to filter by person reads nothing
 * of anyone else's.
 */
export const manifestPersonalTableSchema = z
  .strictObject({
    /** The table's name inside the module's own schema. */
    name: sqlIdentifierSchema,
    /** The text column holding the key of the person the row is about; never null. */
    personColumn: sqlIdentifierSchema,
    /** The text column holding the key of the business the row belongs to; never null. */
    businessColumn: sqlIdentifierSchema,
    /**
     * A boolean column that marks a row about a person as internal: a
     * note the staff keeps about a client, which the client must not
     * read. The person a row is about does not see their internal rows.
     * Absent means the table holds no such rows.
     */
    internalColumn: sqlIdentifierSchema.optional(),
    /**
     * A timestamp-with-time-zone column holding the moment a row stops
     * being kept. From that moment the database shows the row to nobody —
     * not to the person it is about either — and the framework deletes
     * it, together with every row that references it through a cascading
     * foreign key. The module writes the moment with the row and may move
     * it while the row is still shown; NULL means the row stays until its
     * person is erased. A row about a visitor — a person without an
     * account, who has nowhere to ask for erasure — must carry a moment:
     * the database refuses one without.
     *
     * Absent means the rows of this table do not expire by themselves:
     * they leave with the rows of the table they reference through a
     * cascading foreign key, or — when there is no such table — stay
     * until their person is erased, and the table then accepts no row
     * about a visitor.
     */
    expiresColumn: sqlIdentifierSchema.optional(),
    /**
     * What work that acts for no person may do with the rows (see
     * manifestSystemAccessSchema). Absent means nothing: only a
     * transaction that names the person reaches the table.
     */
    systemAccess: manifestSystemAccessSchema.optional(),
  })
  .readonly();
export type ManifestPersonalTable = z.infer<typeof manifestPersonalTableSchema>;

/**
 * A table that holds nothing about any person, with the reason — a
 * sentence a reviewer can check against the columns ("connection
 * settings of the installation; no row refers to a user"). The reason is
 * the declaration: a table is exempt from protection only because
 * someone stated why.
 */
export const manifestImpersonalTableSchema = z
  .strictObject({
    /** The table's name inside the module's own schema. */
    name: sqlIdentifierSchema,
    /** Why no row of the table is about a person. */
    reason: z.string().min(1),
  })
  .readonly();
export type ManifestImpersonalTable = z.infer<typeof manifestImpersonalTableSchema>;

/**
 * What every table of a module's migrations is to people's data. There
 * is no default: a table the migrations create and neither list names
 * stops the application at startup, with the two ways to declare it —
 * so a table of personal data cannot stay unprotected because nobody
 * thought about it.
 */
export const manifestTablesSchema = z
  .strictObject({
    /** Tables whose rows are about people (see manifestPersonalTableSchema). */
    personal: z.array(manifestPersonalTableSchema).readonly(),
    /** Tables that hold nothing about any person (see manifestImpersonalTableSchema). */
    impersonal: z.array(manifestImpersonalTableSchema).readonly(),
  })
  .readonly();
export type ManifestTables = z.infer<typeof manifestTablesSchema>;

/** User menu item declared by a module for the authenticated user dropdown. */
export const manifestUserMenuItemSchema = z
  .strictObject({
    id: z.string(),
    label: z.string(),
    path: z.string(),
    order: z.int(),
    requiresRole: z.string().optional(),
  })
  .readonly();
export type ManifestUserMenuItem = z.infer<typeof manifestUserMenuItemSchema>;

/** Installed module descriptor in gabion.manifest.json. */
export const manifestModuleSchema = z
  .strictObject({
    name: z.string(),
    version: z.string(),
    level: z.string().optional(),
    installedAt: z.string().optional(),
    devOnly: z.boolean().optional(),
    space: pageSpaceSchema,
    styleDir: z.string(),
    files: stringList,
    provides: stringList,
    requires: stringList,
    optional: stringList,
    pages: z.array(manifestPageSchema).readonly(),
    sections: manifestSectionsSchema.optional(),
    userMenu: z.array(manifestUserMenuItemSchema).readonly().optional(),
    /** Widgets the module keeps on the pages of the site (see manifestSiteWidgetSchema). */
    siteWidgets: z.array(manifestSiteWidgetSchema).readonly().optional(),
    /**
     * The business actions the module gates with the authorization
     * contract (see manifestPermissionSchema); absent means the module
     * gates nothing.
     */
    permissions: z.array(manifestPermissionSchema).readonly().optional(),
    /**
     * CSS file names (relative to modules_styles/{styleDir}/) the auth
     * layout links on every auth-flow page. Auth pages live outside the
     * page system, so these files bind through this declaration instead
     * of the page-name map; the declaration is the single source — the
     * layout renders its links from it, and the orphan-CSS warning
     * treats declared files as bound.
     */
    authStyles: stringList.optional(),
    /**
     * CSS files (relative to modules_styles/{styleDir}/) shared by a named
     * group of pages: file name → page names it binds to. The file-name
     * convention binds a root-level file to exactly one page; a file
     * several pages need — but not all of the module's pages — binds
     * through this declaration instead, and to the listed pages only.
     * The orphan-CSS warning treats a declared file as bound; a listed
     * page the module does not declare, or a declared file missing on
     * disk, is reported loudly at startup.
     */
    sharedStyles: z.record(z.string(), stringList).readonly().optional(),
    /** Whether this module has Flyway migrations in db/migration/{styleDir}/. */
    hasMigrations: z.boolean().optional(),
    /**
     * What each table of the module's migrations is to people's data
     * (see manifestTablesSchema). A module that declares it has every
     * table of its schema judged against the declaration at startup.
     */
    tables: manifestTablesSchema.optional(),
    /** Base paths for public API endpoints; SecurityConfig suffixes with /**. */
    apiBasePaths: stringList.optional(),
    /**
     * Public answers of the module that are neither pages nor API:
     * a feed, security.txt, a file of the module's own. Exact
     * paths or path patterns, permitted as written (never suffixed) and
     * only for `space: "public"`; kept out of routes, navigation and the
     * accessibility scan because they are not pages.
     */
    publicResourcePaths: stringList.optional(),
    /**
     * Framework lint rules an eslint-disable directive may name in
     * specific files of this module: file path relative to
     * modules_frontend/{styleDir}/ → rule names. Only a devOnly module
     * may declare it — a file whose subject IS the bypass (a demo of an
     * unprotected request) never reaches production. Exact file paths,
     * no patterns: a grant is bound to the files that justify it. The
     * project's eslint.config.js composes the grants from this
     * declaration, so they leave with the module.
     */
    suppressibleRules: z.record(z.string(), stringList).readonly().optional(),
    /**
     * Frontend files of this module that nothing imports by design —
     * fixtures swapped in by tooling, files loaded by name — as patterns
     * relative to modules_frontend/{styleDir}/. The project's knip
     * config keeps them out of the TypeScript dead-code check, so the
     * exception leaves with the module.
     */
    unreferencedFiles: stringList.optional(),
    /**
     * Java libraries this module's backend needs beyond the template's,
     * as Maven coordinates `group:artifact:version`. The project's build
     * declares them from this list (implementation for a production
     * module, developmentOnly for a devOnly one) and refuses a version
     * the resolution changed, so a module's library has one owner — the
     * module — and leaves with it. The module's frontend dependencies
     * are not here: its own package.json in modules_frontend/{styleDir}/
     * declares them, and npm owns that file.
     */
    javaDependencies: z.array(mavenCoordinateSchema).readonly().optional(),
    /** Git tag marking the baseline state at install/restore/replace time. */
    baselineTag: z.string().optional(),
  })
  .readonly();
export type ManifestModule = z.infer<typeof manifestModuleSchema>;

/** Starter feature opt-out flags. Absent key = default applies. */
export const starterFeaturesSchema = z
  .strictObject({
    navigation: z.boolean().optional(),
    footer: z.boolean().optional(),
    themeToggle: z.boolean().optional(),
  })
  .readonly();
export type StarterFeatures = z.infer<typeof starterFeaturesSchema>;

/** Starter kit descriptor. */
export const manifestStarterSchema = z
  .strictObject({
    name: z.string(),
    version: z.string(),
    features: starterFeaturesSchema,
    files: stringList,
    themes: stringList,
    /**
     * Git tag marking the starter's baseline state — the project's
     * creation or the last replacement of the starter; the starter's
     * edits are measured from it, as a module's are from its own.
     */
    baselineTag: z.string().optional(),
  })
  .readonly();
export type ManifestStarter = z.infer<typeof manifestStarterSchema>;

/** Record of a module replaced during solution installation. */
export const replacedModuleRecordSchema = z
  .strictObject({
    original: z.string(),
    replacement: z.string(),
  })
  .readonly();
export type ReplacedModuleRecord = z.infer<typeof replacedModuleRecordSchema>;

/** Record of an installed solution in the project manifest. */
export const installedSolutionSchema = z
  .strictObject({
    name: z.string(),
    version: z.string(),
    installedAt: z.string(),
    modules: stringList,
    replacedModules: z.array(replacedModuleRecordSchema).readonly(),
    starter: z.string().nullable(),
    previousStarter: z.string().nullable(),
  })
  .readonly();
export type InstalledSolution = z.infer<typeof installedSolutionSchema>;

/**
 * One entry of requiredRuleBundles in gabion.manifest.json. Carries no
 * rule content — only the exact identity of a rule bundle the project
 * requires: a pin is exact ({id, version, sha256}), not a range, so every
 * developer machine runs an identical verification network. A machine
 * whose pool does not contain a matching bundle gets a blocking finding
 * naming the missing policy.
 */
export const requiredRulesBundleSchema = z
  .strictObject({
    id: z.string(),
    version: z.string(),
    /** Content hash of the extracted bundle. */
    sha256: z.string(),
  })
  .readonly();
export type RequiredRulesBundle = z.infer<typeof requiredRulesBundleSchema>;

/** Root structure of gabion.manifest.json. */
export const gabionManifestSchema = z
  .strictObject({
    gabionVersion: z.string(),
    /** Human-readable project name for registry and CLI display. */
    projectName: z.string().optional(),
    /**
     * Extra gateway names the instance answers to, besides its own. The
     * development runtime's instance registry reads them on its own,
     * tolerantly — instance identity must never block startup — and
     * reports each entry it drops.
     */
    dnsAliases: stringList.optional(),
    starter: manifestStarterSchema,
    installedModules: z.array(manifestModuleSchema).readonly(),
    installedSolutions: z.array(installedSolutionSchema).readonly().optional(),
    /**
     * Rule bundles this project requires (exact pins). Absent or empty
     * means the framework's base network only. Managed by
     * `gabion rules require/unrequire`.
     */
    requiredRuleBundles: z.array(requiredRulesBundleSchema).readonly().optional(),
  })
  .readonly();
export type GabionManifest = z.infer<typeof gabionManifestSchema>;

// ==========================================
// Named schemas
// ==========================================

/**
 * Every object schema of the manifest under the name it carries in every
 * language: the TypeScript type above and the Java record generated from
 * it share the name. The order is the order generated sources are
 * written in. A nested object schema absent from this table has no name
 * to generate a type under, and the generator refuses it rather than
 * invent one.
 */
export const MANIFEST_OBJECT_SCHEMAS = {
  GabionManifest: gabionManifestSchema,
  ManifestStarter: manifestStarterSchema,
  StarterFeatures: starterFeaturesSchema,
  ManifestModule: manifestModuleSchema,
  ManifestPage: manifestPageSchema,
  ManifestFormerAddress: manifestFormerAddressSchema,
  ManifestCardImage: manifestCardImageSchema,
  ManifestSections: manifestSectionsSchema,
  ManifestSection: manifestSectionSchema,
  ManifestUserMenuItem: manifestUserMenuItemSchema,
  ManifestSiteWidget: manifestSiteWidgetSchema,
  ManifestPermission: manifestPermissionSchema,
  ManifestTables: manifestTablesSchema,
  ManifestPersonalTable: manifestPersonalTableSchema,
  ManifestSystemAccess: manifestSystemAccessSchema,
  ManifestImpersonalTable: manifestImpersonalTableSchema,
  InstalledSolution: installedSolutionSchema,
  ReplacedModuleRecord: replacedModuleRecordSchema,
  RequiredRulesBundle: requiredRulesBundleSchema,
} as const;

/** Every enum schema of the manifest under its cross-language name. */
export const MANIFEST_ENUM_SCHEMAS = {
  PageSpace: pageSpaceSchema,
  NavPlacement: navPlacementSchema,
  TableOperation: tableOperationSchema,
} as const;
