# 把 src.html 和 data.js 合成一个可直接部署的 index.html（输出到上一级目录）
# 用法：python3 build.py
import re, pathlib
here = pathlib.Path(__file__).resolve().parent
src = (here / 'src.html').read_text(encoding='utf-8')
data = (here / 'data.js').read_text(encoding='utf-8')
data = re.sub(r'\nif \(typeof module.*\n?', '\n', data)
out = src.replace('/*__DATA__*/', data)
(here.parent / 'index.html').write_text(out, encoding='utf-8')
print('已生成 index.html，', len(out.encode('utf-8')), '字节')
