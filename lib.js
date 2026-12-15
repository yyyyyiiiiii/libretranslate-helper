import fs from "node:fs";
import envPaths from "env-paths";
import { Agent } from "undici";
import { fileTypeFromBuffer } from "file-type";

const DEFAULT_CONFIG = {
  host: "http://127.0.0.1:5000",
  input_lang: "de",
  output_lang: "en",
  api_key: "",
  allowUnauthorized: false,
  format: "text",
  alternatives: 3
};

const paths = envPaths("libretranslate-helper");
const config_path = `${paths.config}/config.json`;

if (!fs.existsSync(config_path)) {
  try {
    fs.mkdirSync(paths.config, { recursive: true });
    fs.writeFileSync(config_path, JSON.stringify(DEFAULT_CONFIG));
  } catch (err) {
    console.error(err);
  }
}

export const config = (() => {
  let parsed = true;
  let res = {};
  try {
    res = JSON.parse(fs.readFileSync(config_path, "utf8"));
  } catch (err) {
    console.error(err);
    parsed = false;
  }

  if (!parsed)
    return DEFAULT_CONFIG;

  for (const [key, value] of Object.entries(DEFAULT_CONFIG))
    if (!res[key])
      res[key] = value
  return res;
})();

const _config = config;

export async function languages({dispatcher = {},
				 host = _config.host,
				 allowUnauthorized = _config.allowUnauthorized}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !allowUnauthorized },
    });
  }

  const res = await fetch(`${host}/languages`, {
    dispatcher,
    method: "GET",
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !allowUnauthorized
    }
  });

  const result = await res.json();
  if (create_dispatcher)
    dispatcher.close();

  return result;
}

export async function translate({input,
				 dispatcher = {},
				 host = _config.host,
				 allowUnauthorized = _config.allowUnauthorized,
				 api_key = _config.api_key,
				 input_lang = _config.input_lang,
				 output_lang = _config.output_lang,
				 format = _config.format,
				 alternatives = _config.alternatives}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !allowUnauthorized },
    });
  }

  const res = await fetch(`${host}/translate`, {
    dispatcher,
	  method: "POST",
	  body: JSON.stringify({
		  q: input,
		  source: input_lang,
		  target: output_lang,
		  format,
		  alternatives,
		  api_key
	  }),
	  headers: { "Content-Type": "application/json" },
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !allowUnauthorized
    }
  });

  const result = await res.json();

  if (create_dispatcher)
    dispatcher.close();

  return result;
}

export async function translate_file({input,
				      dispatcher = {},
				      host = _config.host,
				      allowUnauthorized = _config.allowUnauthorized,
				      api_key = _config.api_key,
				      input_lang = _config.input_lang,
				      output_lang = _config.output_lang}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !allowUnauthorized },
    });
  }

  const data = fs.readFileSync(input);
  const type = await fileTypeFromBuffer(data);
  const file = new Blob([data], { type: type?.mime || "text/plain" });
  const form = new FormData();
  form.append("file", file, input);
  form.append("source", input_lang);
  form.append("target", output_lang);
  form.append("api_key", api_key);

  let res = await fetch(`${host}/translate_file`, {
    dispatcher,
	  method: "POST",
	  body: form,
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !allowUnauthorized
    }
  });

  const result = await res.json();

  if (result?.error) {
    throw new Error(result.error);
  }

  const translatedFileUrl = (host +
    result.translatedFileUrl.slice(result.translatedFileUrl.indexOf("/download_file")));

  res = await fetch(`${translatedFileUrl}`, {
    dispatcher,
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !allowUnauthorized
    }
  });

  if (!res.ok) {
    throw new Error(`Failed to download translated file: ${res.status} ${res.statusText}`);
  }

  const bytes = Buffer.from(await res.arrayBuffer());

  if (create_dispatcher)
    dispatcher.close();

  return bytes.toString("utf8");
}

export async function detect({input, dispatcher = {},
			      host = _config.host,
			      allowUnauthorized = _config.allowUnauthorized,
			      api_key = _config.api_key}) {
  let create_dispatcher = !(dispatcher instanceof Agent);
  if (create_dispatcher) {
    dispatcher = new Agent({
      headersTimeout: 0,
      bodyTimeout: 0,
      connect: { rejectUnauthorized: !allowUnauthorized },
    
    });
  }

  const res = await fetch(`${host}/detect`, {
    dispatcher,
	  method: "POST",
	  body: JSON.stringify({
		  q: input,
		  api_key
	  }),
	  headers: { "Content-Type": "application/json" },
    // bun
    timeout: false,
    tls: {
      rejectUnauthorized: !allowUnauthorized
    }
  });

  const result = await res.json();

  if (create_dispatcher)
    dispatcher.close();

  return result;
}
