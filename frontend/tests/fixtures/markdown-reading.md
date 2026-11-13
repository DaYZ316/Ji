# Markdown 阅读验证

## 二级标题

### 三级标题

#### 四级标题

##### 五级标题

###### 六级标题

**粗体**、_斜体_、_**粗斜体**_、~~删除线~~、`行内代码`。

上标 x^2^，下标 H~2~O。转义：\*不是斜体\*、\`不是代码\`、\^不是上标\^、\~不是下标\~。

- 第一条
  - 子条目
    - 再一层
- 第二条

3. 第三步
4. 第四步
   1. 子步骤

- [x] 已完成
- [ ] 待完成

> 一级引用
>
> > 嵌套引用
>
> **引用强调**与 `代码`

```javascript
// 语法高亮
const sum = (a, b) => 'text' + 3
```

````markdown
```python
print("hello")
```
````

    plain text code block
    second line

| 左对齐   |   居中   |   右对齐 |
| :------- | :------: | -------: |
| `代码`   | **加粗** |     3.14 |
| 较长内容 |    中    | ~~删除~~ |

[外部链接](https://example.com/source '参考资料')，<https://example.com>，[引用链接][source]。

![加载失败时保留此说明](/markdown-fixture-missing.png '图片说明')

脚注引用[^note]，再次引用[^note]，另一个脚注[^other]。

---

<details open onclick="alert(1)"><summary>可折叠内容</summary>
**折叠体粗体**与 H~2~O

- 折叠体列表

```html
<details><summary>代码中的标签不激活</summary></details>
```

公式 $x^2$。
</details>

<sup>上标</sup>、<sub>下标</sub>、<mark>标记</mark>、<kbd>Enter</kbd><br>换行。

行内公式 $E=mc^2$，另外一种 \(a^2+b^2=c^2\)。

\[
\begin{aligned}
\nabla\cdot\mathbf{E}&=\frac{\rho}{\varepsilon_0}\\
\nabla\cdot\mathbf{B}&=0\\
\nabla\times\mathbf{E}&=-\frac{\partial\mathbf{B}}{\partial t}\\
\nabla\times\mathbf{B}&=\mu_0\mathbf{J}+\mu_0\varepsilon_0\frac{\partial\mathbf{E}}{\partial t}
\end{aligned}
\]

$$
A=\begin{pmatrix}a_{11}&a_{12}\\a_{21}&a_{22}\end{pmatrix},\quad
f(x)=\begin{cases}x^2,&x\ge 0\\-x,&x<0\end{cases}
$$

[source]: https://example.com/reference

[^note]: 第一条脚注含有 **粗体** 和 `代码`。

[^other]: 第二条脚注。
