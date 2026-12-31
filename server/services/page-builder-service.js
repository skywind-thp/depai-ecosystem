import {
  HttpError,
  PAGE_BUILDER_COLLECTION,
  PAGE_BUILDER_MAX_DOCUMENT_BYTES,
} from '../shared/constants.js';

function assertFirestoreDocumentSize(record) {
  const bytes = Buffer.byteLength(JSON.stringify(record), 'utf8');
  if (bytes > PAGE_BUILDER_MAX_DOCUMENT_BYTES) {
    throw new HttpError(400, 'Page document exceeds the maximum Firestore size limit.');
  }
}

export function createPageBuilderService({ adminDb, now = () => Date.now() }) {
  const pageCollection = () => adminDb.collection(PAGE_BUILDER_COLLECTION);

  async function listPages() {
    const snapshot = await pageCollection().orderBy('updatedAt', 'desc').limit(100).get();
    return snapshot.docs.map((doc) => {
      const row = doc.data();
      return {
        slug: doc.id,
        title: row.title,
        engine: row.engine,
        status: row.status,
        updatedAt: row.updatedAt,
        publishedAt: row.publishedAt || null,
        version: row.version || 0,
      };
    });
  }

  async function getPage(slug) {
    const snapshot = await pageCollection().doc(slug).get();
    if (!snapshot.exists) return null;
    return { slug, ...snapshot.data() };
  }

  async function saveDraft(payload, adminUser) {
    const pageRef = pageCollection().doc(payload.slug);
    const timestamp = new Date(now()).toISOString();

    return adminDb.runTransaction(async (transaction) => {
      const currentSnapshot = await transaction.get(pageRef);
      const current = currentSnapshot.exists ? currentSnapshot.data() : {};
      if (current.engine && current.engine !== payload.engine) {
        throw new HttpError(409, 'A page cannot change builder engine after creation.');
      }

      const version = (Number(current.version) || 0) + 1;
      const draft = payload.engine === 'grapesjs'
        ? { html: payload.html, css: payload.css }
        : { data: payload.data };
      const record = {
        title: payload.title,
        engine: payload.engine,
        draft,
        version,
        status: current.status === 'published' ? 'published' : 'draft',
        createdBy: current.createdBy || adminUser.uid,
        updatedBy: adminUser.uid,
        createdAt: current.createdAt || timestamp,
        updatedAt: timestamp,
        published: current.published || null,
        publishedAt: current.publishedAt || null,
        publishedTitle: current.publishedTitle || null,
        publishedVersion: current.publishedVersion || null,
      };

      assertFirestoreDocumentSize(record);

      transaction.set(pageRef, record);
      transaction.create(pageRef.collection('versions').doc(String(version).padStart(8, '0')), {
        version,
        title: payload.title,
        engine: payload.engine,
        snapshot: record.draft,
        createdAt: timestamp,
        createdBy: adminUser.uid,
        action: 'save',
      });

      return { version, updatedAt: timestamp, status: record.status };
    });
  }

  async function publishPage(payload, adminUser) {
    const pageRef = pageCollection().doc(payload.slug);
    const timestamp = new Date(now()).toISOString();

    return adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(pageRef);
      const current = snapshot.exists ? snapshot.data() : {};
      if (current.engine && current.engine !== payload.engine) {
        throw new HttpError(409, 'A page cannot change builder engine after creation.');
      }

      const version = (Number(current.version) || 0) + 1;
      const published = payload.engine === 'grapesjs'
        ? { html: payload.html, css: payload.css }
        : { data: payload.data };
      const record = {
        title: payload.title,
        engine: payload.engine,
        draft: published,
        published,
        version,
        status: 'published',
        createdBy: current.createdBy || adminUser.uid,
        updatedBy: adminUser.uid,
        publishedBy: adminUser.uid,
        createdAt: current.createdAt || timestamp,
        updatedAt: timestamp,
        publishedAt: timestamp,
        publishedTitle: payload.title,
        publishedVersion: version,
      };

      assertFirestoreDocumentSize(record);

      transaction.set(pageRef, record);
      transaction.create(pageRef.collection('versions').doc(String(version).padStart(8, '0')), {
        version,
        title: payload.title,
        engine: payload.engine,
        snapshot: published,
        createdAt: timestamp,
        createdBy: adminUser.uid,
        action: 'publish',
      });

      return { version, publishedAt: timestamp };
    });
  }

  async function listVersions(slug) {
    const snapshot = await pageCollection()
      .doc(slug)
      .collection('versions')
      .orderBy('version', 'desc')
      .limit(50)
      .get();
    return snapshot.docs.map((doc) => doc.data());
  }

  async function restoreVersion(slug, version, adminUser) {
    const pageRef = pageCollection().doc(slug);
    const sourceRef = pageRef.collection('versions').doc(String(version).padStart(8, '0'));
    const timestamp = new Date(now()).toISOString();

    return adminDb.runTransaction(async (transaction) => {
      const [pageSnapshot, sourceSnapshot] = await Promise.all([
        transaction.get(pageRef),
        transaction.get(sourceRef),
      ]);
      if (!pageSnapshot.exists || !sourceSnapshot.exists) {
        throw new HttpError(404, 'Page or version not found.');
      }

      const current = pageSnapshot.data();
      const source = sourceSnapshot.data();
      if (current.engine !== source.engine) {
        throw new HttpError(400, 'Version engine does not match current page.');
      }

      const nextVersion = (Number(current.version) || 0) + 1;
      const restoredTitle = source.title || current.title;
      const record = {
        ...current,
        title: restoredTitle,
        draft: source.snapshot,
        version: nextVersion,
        status: current.status === 'published' ? 'published' : 'draft',
        updatedAt: timestamp,
        updatedBy: adminUser.uid,
      };

      assertFirestoreDocumentSize(record);

      transaction.set(pageRef, record);
      transaction.create(pageRef.collection('versions').doc(String(nextVersion).padStart(8, '0')), {
        version: nextVersion,
        title: restoredTitle,
        engine: source.engine,
        snapshot: source.snapshot,
        createdAt: timestamp,
        createdBy: adminUser.uid,
        action: 'restore',
        restoredFrom: version,
      });

      return { version: nextVersion, updatedAt: timestamp };
    });
  }

  async function getPublishedPage(slug) {
    const snapshot = await pageCollection().doc(slug).get();
    const page = snapshot.exists ? snapshot.data() : null;
    if (!page || page.status !== 'published' || !page.published) {
      return null;
    }
    return {
      slug,
      title: page.publishedTitle || page.title,
      engine: page.engine,
      content: page.published,
      publishedAt: page.publishedAt,
      version: page.publishedVersion || page.version,
    };
  }

  return {
    listPages,
    getPage,
    saveDraft,
    publishPage,
    listVersions,
    restoreVersion,
    getPublishedPage,
  };
}
