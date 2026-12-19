# Deploying the frontend to MonsterASP (panther.runasp.net)

The site runs the Next.js **standalone** build (`output: 'standalone'` in `next.config.ts`) under IIS
HttpPlatformHandler, which starts `node server.js` (see `web.config`).

## Build the package

Node 22+ is required.

```sh
cd frontend
npm ci
npm run build                       # uses .env.production (API at https://stoore.runasp.net)
rm -rf ../dist && mkdir ../dist
cp -r .next/standalone/. ../dist/
mkdir -p ../dist/.next && cp -r .next/static ../dist/.next/static
cp -r public ../dist/public
cp deploy/web.config ../dist/web.config
```

## Upload with Web Deploy

Download the publish profile from Control Panel → Websites → site → Deploy (keep it out of git; it
holds the deploy password). With `msdeploy.exe` (Web Deploy V3):

```powershell
msdeploy -verb:sync -source:contentPath="<path>\dist" `
  -dest:contentPath="<site>",computerName="https://<publishUrl>:8172/msdeploy.axd?site=<site>",userName="<user>",password="<password>",authType="Basic",includeAcls="False" `
  "-skip:objectName=dirPath,absolutePath=\\\.well-known" "-skip:objectName=filePath,absolutePath=\\\.well-known\\" `
  -allowUntrusted -disableLink:AppPoolExtension -disableLink:ContentExtension -disableLink:CertificateExtension
```

The `-skip` rules keep the `.well-known` folder that the host uses for Let's Encrypt.

Add `-enableRule:AppOffline` (and touch `dist/web.config`) so IIS restarts `node server.js`: when
only `.next` files change, the running Node process keeps serving the old build.

## HTTPS

`*.runasp.net` is covered by the host's Let's Encrypt wildcard certificate. `web.config` redirects
HTTP to HTTPS (needed: the auth cookies are `Secure`).
