#!/bin/bash
# no verbose
set +x

# config
envFilename='.env.production'
nextFolder='./.next/'

function apply_path {
  # read all config file  
  while read -r line || [ -n "$line" ]; do
    # the file has CRLF line endings on a Windows checkout: a trailing \r would match nothing
    line="${line%$'\r'}"
    # no comment or not empty
    if [ "${line:0:1}" == "#" ] || [ "${line}" == "" ]; then
      continue
    fi
    
    # split
    configName="$(cut -d'=' -f1 <<<"$line")"
    configValue="$(cut -d'=' -f2 <<<"$line")"    
    
    # get system env
    envValue=$(env | grep "^$configName=" | grep -oe '[^=]*$');
    
    # if config found
    if [ -n "$configValue" ] && [ -n "$envValue" ]; then
      # replace all
      echo "Replace: ${configValue} with: ${envValue}"
      # server.js: the standalone server of Next embeds its own copy of the runtime config
      find $nextFolder ./server.js \( -type d -name .git -prune \) -o -type f -print0 | xargs -0 sed -i "s#$configValue#$envValue#g"
    fi
  done < $envFilename
}
  
apply_path
echo "Starting Nextjs"
exec "$@"
